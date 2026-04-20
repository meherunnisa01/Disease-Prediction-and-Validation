# Patient profile and history API routes
from flask import Blueprint, request, jsonify, g
from utils.db import db_client
from api.middleware.auth import require_auth, require_role, require_patient_own_data
from datetime import datetime
import uuid

patient_bp = Blueprint('patients', __name__)

@patient_bp.route('', methods=['POST'])
@require_role(['doctor', 'admin'])
def create_patient():
    """Create new patient profile (Doctor/Admin only)"""
    try:
        data = request.json
        required_fields = ['name', 'age', 'gender', 'email', 'phone']
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'Missing required field: {field}'}), 400

        # Check if patient exists
        existing = db_client.db.patients.find_one({
            '$or': [
                {'email': data['email']},
                {'phone': data['phone']}
            ]
        })

        if existing:
            return jsonify({
                'success': True, 
                'message': 'Patient exists',
                'patient_id': existing['patient_id']
            }), 200

        patient = {
            'patient_id': str(uuid.uuid4())[:8],
            'name': data['name'],
            'age': data['age'],
            'gender': data['gender'],
            'email': data['email'],
            'phone': data['phone'],
            'created_by': g.user_id,
            'created_date': datetime.utcnow(),
            'last_visit': None,
            'total_records': 0,
            'risk_summary': {}
        }

        result = db_client.db.patients.insert_one(patient)
        db_client.persist_local_fallback_data()
        return jsonify({
            'success': True,
            'patient_id': patient['patient_id'],
            'message': 'Patient created successfully'
        }), 201

    except Exception as e:
        print(f"Error creating patient: {e}")
        return jsonify({'error': 'Failed to create patient'}), 500

@patient_bp.route('/<patient_id>', methods=['GET'])
@require_patient_own_data
def get_patient_profile(patient_id):
    """Get patient profile + history summary"""
    try:
        # Get patient profile
        patient = db_client.db.patients.find_one(
            {'patient_id': patient_id},
            {'_id': 0}
        )

        if not patient:
            return jsonify({'error': 'Patient not found'}), 404

        # Get history summary
        records_count = db_client.db.records.count_documents({'patient_id': patient_id})
        recent_records = list(db_client.db.records.find(
            {'patient_id': patient_id},
            {'_id': 0, 'record_id': 1, 'timestamp': 1, 'prediction_result.risk': 1}
        ).sort('timestamp', -1).limit(5))

        # Risk distribution
        risk_dist = db_client.db.records.aggregate([
            {'$match': {'patient_id': patient_id}},
            {'$group': {'_id': '$prediction_result.risk', 'count': {'$sum': 1}}}
        ])

        risk_summary = {doc['_id']: doc['count'] for doc in list(risk_dist)}

        patient['history_summary'] = {
            'total_records': records_count,
            'recent_records': recent_records,
            'risk_distribution': risk_summary
        }

        return jsonify({
            'success': True,
            'patient': patient
        }), 200

    except Exception as e:
        print(f"Error fetching patient profile: {e}")
        return jsonify({'error': 'Failed to fetch patient profile'}), 500

@patient_bp.route('/<patient_id>', methods=['PUT'])  
@require_role(['doctor', 'admin'])
def update_patient_profile(patient_id):
    """Update patient profile (Doctor/Admin)"""
    try:
        data = request.json
        allowed_fields = ['name', 'age', 'gender', 'email', 'phone', 'notes']
        update_data = {k: v for k, v in data.items() if k in allowed_fields}

        if not update_data:
            return jsonify({'error': 'No valid fields to update'}), 400

        update_data['modified_date'] = datetime.utcnow()
        update_data['modified_by'] = g.user_id

        result = db_client.db.patients.update_one(
            {'patient_id': patient_id},
            {'$set': update_data}
        )
        if result.modified_count > 0:
            db_client.persist_local_fallback_data()

        if result.modified_count == 0:
            return jsonify({'error': 'Patient not found or no changes'}), 404

        return jsonify({
            'success': True,
            'message': 'Patient profile updated'
        }), 200

    except Exception as e:
        print(f"Error updating patient profile: {e}")
        return jsonify({'error': 'Failed to update profile'}), 500

@patient_bp.route('/search', methods=['GET'])
@require_role(['doctor', 'admin'])
def search_patients():
    """Search patients by name/email/phone"""
    try:
        query = request.args.get('q', '')
        if len(query) < 2:
            return jsonify({'success': True, 'patients': []}), 200

        patients = list(db_client.db.patients.find({
            '$or': [
                {'name': {'$regex': query, '$options': 'i'}},
                {'email': {'$regex': query, '$options': 'i'}},
                {'phone': {'$regex': query, '$options': 'i'}}
            ]
        }, {'_id': 0, 'password': 0}).limit(10))

        return jsonify({
            'success': True,
            'patients': patients
        }), 200

    except Exception as e:
        print(f"Error searching patients: {e}")
        return jsonify({'error': 'Search failed'}), 500
