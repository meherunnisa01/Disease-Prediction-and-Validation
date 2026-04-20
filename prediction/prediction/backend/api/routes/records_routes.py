# Records API routes for persistent patient record storage
from flask import Blueprint, request, jsonify, g
from utils.db import db_client
from api.middleware.auth import require_auth, require_role, require_patient_own_data, require_doctor_own_data
from datetime import datetime
import uuid

records_bp = Blueprint('records', __name__)


def _derive_doctor_name(user_email, user_id):
    """Build a human-readable doctor name from auth payload."""
    if user_email and '@' in user_email:
        local_part = user_email.split('@')[0].replace('.', ' ').replace('_', ' ').strip()
        if local_part:
            return f"Dr. {local_part.title()}"
    suffix = (user_id or 'Unknown')[-4:]
    return f"Dr. {suffix}"


def _ensure_doctor_name(record):
    """Add doctor_name for old records that don't have it yet."""
    if record.get('doctor_name'):
        return record
    suffix = (record.get('doctor_id') or 'Unknown')[-4:]
    record['doctor_name'] = f"Dr. {suffix}"
    return record

@records_bp.route('/submit', methods=['POST'])
@require_auth
def submit_record():
    """Submit a new patient record (Doctor only)"""
    try:
        if db_client.db is None:
            return jsonify({
                'error': 'Database is not connected. Start MongoDB on localhost:27017 and try again.'
            }), 503

        if g.user_role != 'doctor':
            return jsonify({'error': 'Only doctors can submit patient records'}), 403

        data = request.json
        if not data:
            return jsonify({'error': 'No data provided'}), 400

        required_fields = ['patient_id', 'symptoms', 'prediction_result']
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'Missing required field: {field}'}), 400

        # Create record document
        record = {
            'record_id': str(uuid.uuid4()),
            'patient_id': data['patient_id'],
            'doctor_id': g.user_id,
            'doctor_name': _derive_doctor_name(getattr(g, 'user_email', None), g.user_id),
            'symptoms': data['symptoms'],
            'prediction_result': data['prediction_result'],
            'timestamp': datetime.utcnow(),
            'created_by': g.user_id,
            'role': g.user_role
        }

        # Insert into database
        result = db_client.db.records.insert_one(record)
        db_client.persist_local_fallback_data()

        return jsonify({
            'success': True,
            'record_id': record['record_id'],
            'message': 'Record submitted successfully'
        }), 201

    except Exception as e:
        print(f"Error submitting record: {e}")
        return jsonify({'error': 'Failed to submit record'}), 500

@records_bp.route('/patient/<patient_id>', methods=['GET'])
@require_patient_own_data
def get_patient_records(patient_id):
    """Get records for a specific patient (Patient can only access own records)"""
    try:
        records = list(db_client.db.records.find(
            {'patient_id': patient_id},
            {'_id': 0}
        ).sort('timestamp', -1))
        records = [_ensure_doctor_name(record) for record in records]

        return jsonify({
            'success': True,
            'records': records,
            'count': len(records)
        }), 200

    except Exception as e:
        print(f"Error fetching patient records: {e}")
        return jsonify({'error': 'Failed to fetch records'}), 500

@records_bp.route('/doctor/<doctor_id>', methods=['GET'])
@require_doctor_own_data
def get_doctor_records(doctor_id):
    """Get records created by a specific doctor (Doctor can only access own records)"""
    try:
        records = list(db_client.db.records.find(
            {'doctor_id': doctor_id},
            {'_id': 0}
        ).sort('timestamp', -1))
        records = [_ensure_doctor_name(record) for record in records]

        return jsonify({
            'success': True,
            'records': records,
            'count': len(records)
        }), 200

    except Exception as e:
        print(f"Error fetching doctor records: {e}")
        return jsonify({'error': 'Failed to fetch records'}), 500

@records_bp.route('/all', methods=['GET'])
@require_role(['admin'])
def get_all_records():
    """Get all records (Admin only)"""
    try:
        # Get pagination parameters
        page = int(request.args.get('page', 1))
        limit = int(request.args.get('limit', 50))
        skip = (page - 1) * limit

        # Get filter parameters
        patient_id = request.args.get('patient_id')
        doctor_id = request.args.get('doctor_id')
        risk_level = request.args.get('risk_level')

        # Build query
        query = {}
        if patient_id:
            query['patient_id'] = patient_id
        if doctor_id:
            query['doctor_id'] = doctor_id
        if risk_level:
            query['prediction_result.risk'] = risk_level

        # Get records
        records = list(db_client.db.records.find(
            query,
            {'_id': 0}
        ).sort('timestamp', -1).skip(skip).limit(limit))
        records = [_ensure_doctor_name(record) for record in records]

        # Get total count
        total_count = db_client.db.records.count_documents(query)

        # Get doctor performance metrics
        doctor_stats = get_doctor_performance_stats()

        return jsonify({
            'success': True,
            'records': records,
            'pagination': {
                'page': page,
                'limit': limit,
                'total': total_count,
                'pages': (total_count + limit - 1) // limit
            },
            'doctor_stats': doctor_stats
        }), 200

    except Exception as e:
        print(f"Error fetching all records: {e}")
        return jsonify({'error': 'Failed to fetch records'}), 500

def get_doctor_performance_stats():
    """Get aggregated statistics for doctor performance"""
    try:
        pipeline = [
            {
                '$group': {
                    '_id': '$doctor_id',
                    'doctor_name': {'$max': '$doctor_name'},
                    'total_patients': {'$addToSet': '$patient_id'},
                    'total_records': {'$sum': 1},
                    'high_risk_count': {
                        '$sum': {
                            '$cond': [{'$eq': ['$prediction_result.risk', 'High']}, 1, 0]
                        }
                    },
                    'moderate_risk_count': {
                        '$sum': {
                            '$cond': [{'$eq': ['$prediction_result.risk', 'Moderate']}, 1, 0]
                        }
                    },
                    'low_risk_count': {
                        '$sum': {
                            '$cond': [{'$eq': ['$prediction_result.risk', 'Low']}, 1, 0]
                        }
                    }
                }
            },
            {
                '$project': {
                    'doctor_id': '$_id',
                    'doctor_name': {
                        '$ifNull': ['$doctor_name', {'$concat': ['Dr. ', {'$substrCP': ['$_id', 0, 4]}]}]
                    },
                    'total_patients': {'$size': '$total_patients'},
                    'total_records': 1,
                    'high_risk_count': 1,
                    'moderate_risk_count': 1,
                    'low_risk_count': 1,
                    'avg_risk_score': {
                        '$divide': [
                            {'$add': [
                                {'$multiply': ['$high_risk_count', 3]},
                                {'$multiply': ['$moderate_risk_count', 2]},
                                {'$multiply': ['$low_risk_count', 1]}
                            ]},
                            '$total_records'
                        ]
                    }
                }
            },
            {
                '$sort': {'total_records': -1}
            }
        ]

        stats = list(db_client.db.records.aggregate(pipeline))
        return stats

    except Exception as e:
        print(f"Error getting doctor stats: {e}")
        return []

@records_bp.route('/stats', methods=['GET'])
@require_role(['admin'])
def get_system_stats():
    """Get system-wide statistics"""
    try:
        # Total records
        total_records = db_client.db.records.count_documents({})

        # Records by risk level
        risk_stats = list(db_client.db.records.aggregate([
            {
                '$group': {
                    '_id': '$prediction_result.risk',
                    'count': {'$sum': 1}
                }
            }
        ]))

        # Records by disease type
        disease_stats = list(db_client.db.records.aggregate([
            {
                '$group': {
                    '_id': '$prediction_result.disease',
                    'count': {'$sum': 1}
                }
            }
        ]))

        # Recent activity (last 30 days)
        thirty_days_ago = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
        recent_records = db_client.db.records.count_documents({
            'timestamp': {'$gte': thirty_days_ago}
        })

        return jsonify({
            'success': True,
            'stats': {
                'total_records': total_records,
                'recent_records': recent_records,
                'risk_distribution': risk_stats,
                'disease_distribution': disease_stats
            }
        }), 200

    except Exception as e:
        print(f"Error getting system stats: {e}")
        return jsonify({'error': 'Failed to fetch statistics'}), 500


@records_bp.route('/<record_id>', methods=['PUT'])
@require_auth
def update_record(record_id):
    """Update existing record (Doctor only - own records)"""
    try:
        if g.user_role != 'doctor':
            return jsonify({'error': 'Only doctors can update records'}), 403

        data = request.json
        if not data:
            return jsonify({'error': 'No update data provided'}), 400

        # Verify doctor owns this record
        existing_record = db_client.db.records.find_one({'record_id': record_id})
        if not existing_record:
            return jsonify({'error': 'Record not found'}), 404

        if existing_record['doctor_id'] != g.user_id:
            return jsonify({'error': 'Can only update your own records'}), 403

        # Allowed update fields
        allowed_updates = ['notes', 'followup_date', 'status', 'updated_prediction_result']
        update_data = {k: v for k, v in data.items() if k in allowed_updates}

        if not update_data:
            return jsonify({'error': 'No valid fields to update'}), 400

        update_data['last_updated'] = datetime.utcnow()
        update_data['last_updated_by'] = g.user_id

        # Update record
        result = db_client.db.records.update_one(
            {'record_id': record_id},
            {'$set': update_data}
        )
        if result.modified_count > 0:
            db_client.persist_local_fallback_data()

        if result.modified_count == 0:
            return jsonify({'error': 'No changes made or record not found'}), 400

        return jsonify({
            'success': True,
            'message': 'Record updated successfully',
            'record_id': record_id
        }), 200

    except Exception as e:
        print(f"Error updating record: {e}")
        return jsonify({'error': 'Failed to update record'}), 500
