# Seed test data for records/history system
from utils.db import db_client
import uuid
from datetime import datetime, timedelta

def seed_test_data():
    if db_client.db is None:
        print("MongoDB not available")
        return

    # Test patients
    patients = [
        {
            'patient_id': 'PT001',
            'name': 'John Doe',
            'age': 45,
            'gender': 'Male',
            'email': 'john@example.com',
            'phone': '+1-555-0101',
            'created_date': datetime.now()
        },
        {
            'patient_id': 'PT002', 
            'name': 'Jane Smith',
            'age': 32,
            'gender': 'Female',
            'email': 'jane@example.com',
            'phone': '+1-555-0102',
            'created_date': datetime.now()
        }
    ]

    # Insert patients
    for patient in patients:
        db_client.db.patients.replace_one(
            {'patient_id': patient['patient_id']},
            patient,
            upsert=True
        )

    # Test records
    records = [
        {
            'record_id': str(uuid.uuid4())[:8],
            'patient_id': 'PT001',
            'doctor_id': 'DOC001',
            'symptoms': ['fatigue', 'thirst'],
            'prediction_result': {
                'risk': 'High',
                'confidence': 0.92,
                'disease': 'diabetes',
                'explanation': {'Glucose': 'Very high', 'BMI': 'Obese'}
            },
            'timestamp': datetime.now() - timedelta(days=1),
            'notes': 'Initial diagnosis'
        },
        {
            'record_id': str(uuid.uuid4())[:8],
            'patient_id': 'PT002',
            'doctor_id': 'DOC001',
            'symptoms': ['chest pain'],
            'prediction_result': {
                'risk': 'Moderate',
                'confidence': 0.78,
                'disease': 'heart',
                'explanation': {'BP': 'Elevated', 'BMI': 'Normal'}
            },
            'timestamp': datetime.now(),
            'notes': 'Follow-up'
        }
    ]

    # Insert records
    for record in records:
        db_client.db.records.replace_one(
            {'record_id': record['record_id']},
            record,
            upsert=True
        )

    print("✅ Seeded 2 patients + 2 records")
    print("Test:")
    print("- Patient PT001: High diabetes risk")
    print("- Patient PT002: Moderate heart risk") 

if __name__ == '__main__':
    seed_test_data()
