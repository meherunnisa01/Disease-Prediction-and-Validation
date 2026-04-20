from pymongo import MongoClient, ASCENDING, DESCENDING
from pymongo.errors import ConnectionFailure
import logging
import os
from bson import json_util

logger = logging.getLogger(__name__)
try:
    import mongomock
except ImportError:
    mongomock = None

class MongoDBClient:
    _instance = None

    def __new__(cls, uri="mongodb://localhost:27017/", db_name="healthcare_ai"):
        if cls._instance is None:
            cls._instance = super(MongoDBClient, cls).__new__(cls)
            cls._instance._is_local_fallback = False
            cls._instance._local_file = os.path.join(
                os.path.dirname(os.path.dirname(__file__)),
                'data',
                'local_db.json'
            )
            try:
                cls._instance.client = MongoClient(uri, serverSelectionTimeoutMS=5000)
                cls._instance.client.admin.command('ping')
                cls._instance.db = cls._instance.client[db_name]
                cls._instance._initialize_collections()
                logger.info(f"Connected to MongoDB: {uri} / Database: {db_name}")
            except ConnectionFailure as e:
                logger.error(f"Failed to connect to MongoDB at {uri}: {e}")
                if mongomock is not None:
                    logger.warning("Falling back to local MongoDB mock (mongomock) with file persistence.")
                    cls._instance.client = mongomock.MongoClient()
                    cls._instance.db = cls._instance.client[db_name]
                    cls._instance._is_local_fallback = True
                    cls._instance._initialize_collections()
                    cls._instance._load_local_fallback_data()
                else:
                    cls._instance.client = None
                    cls._instance.db = None
        return cls._instance

    def _initialize_collections(self):
        """Create collections and enforce necessary indexes."""
        if self.db is None:
            return

        # Users collection
        if 'users' not in self.db.list_collection_names():
            self.db.create_collection('users')
        self.db.users.create_index([("email", ASCENDING)], unique=True)
        self.db.users.create_index([("role", ASCENDING)])

        # Patients collection
        if 'patients' not in self.db.list_collection_names():
            self.db.create_collection('patients')
        self.db.patients.create_index([("user_id", ASCENDING)], unique=True)

        # Doctors collection
        if 'doctors' not in self.db.list_collection_names():
            self.db.create_collection('doctors')
        self.db.doctors.create_index([("user_id", ASCENDING)], unique=True)

        # Medical Records (History)
        if 'medical_records' not in self.db.list_collection_names():
            self.db.create_collection('medical_records')
        self.db.medical_records.create_index([("patient_id", ASCENDING)])
        self.db.medical_records.create_index([("date", DESCENDING)])

        # Patient Records (for doctor submissions)
        if 'records' not in self.db.list_collection_names():
            self.db.create_collection('records')
        self.db.records.create_index([("patient_id", ASCENDING)])
        self.db.records.create_index([("doctor_id", ASCENDING)])
        self.db.records.create_index([("timestamp", DESCENDING)])

        # Patient Records collection for persistent storage
        if 'records' not in self.db.list_collection_names():
            self.db.create_collection('records')
        self.db.records.create_index([("record_id", ASCENDING)], unique=True)
        self.db.records.create_index([("patient_id", ASCENDING)])
        self.db.records.create_index([("doctor_id", ASCENDING)])
        self.db.records.create_index([("timestamp", DESCENDING)])
        # Text index for Semantic/Keyword search fallbacks
        self.db.medical_records.create_index([("description", "text"), ("diagnosis", "text")])

        # Prescriptions
        if 'prescriptions' not in self.db.list_collection_names():
            self.db.create_collection('prescriptions')
        self.db.prescriptions.create_index([("patient_id", ASCENDING)])
        self.db.prescriptions.create_index([("date_uploaded", DESCENDING)])

        # Predictions Logging
        if 'predictions' not in self.db.list_collection_names():
            self.db.create_collection('predictions')
        self.db.predictions.create_index([("patient_id", ASCENDING)])
        self.db.predictions.create_index([("timestamp", DESCENDING)])

    def _load_local_fallback_data(self):
        """Load persisted data for mongomock fallback mode."""
        if not self._is_local_fallback or self.db is None:
            return
        if not os.path.exists(self._local_file):
            return

        try:
            with open(self._local_file, 'r', encoding='utf-8') as f:
                payload = json_util.loads(f.read() or "{}")

            for collection_name in ['patients', 'records']:
                docs = payload.get(collection_name, [])
                if docs:
                    self.db[collection_name].delete_many({})
                    self.db[collection_name].insert_many(docs)
            logger.info("Loaded local fallback data from disk.")
        except Exception as e:
            logger.error(f"Failed loading local fallback data: {e}")

    def persist_local_fallback_data(self):
        """Persist key collections when running on local fallback."""
        if not self._is_local_fallback or self.db is None:
            return

        try:
            os.makedirs(os.path.dirname(self._local_file), exist_ok=True)
            payload = {
                'patients': list(self.db.patients.find({}, {'_id': 0})),
                'records': list(self.db.records.find({}, {'_id': 0}))
            }
            with open(self._local_file, 'w', encoding='utf-8') as f:
                f.write(json_util.dumps(payload, indent=2))
        except Exception as e:
            logger.error(f"Failed persisting local fallback data: {e}")

# Global singleton
db_client = MongoDBClient()
