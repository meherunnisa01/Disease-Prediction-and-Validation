# Authentication middleware
from flask import request, jsonify, g
from functools import wraps
import os
from datetime import datetime, timedelta

try:
    import jwt
except ImportError as e:
    raise ImportError(
        "Missing PyJWT dependency. Install it with `pip install PyJWT` or add it to backend/requirements.txt."
    ) from e

# Mock JWT secret for demo purposes
JWT_SECRET = os.getenv('JWT_SECRET', 'your-secret-key-here')

def create_token(user_id, role):
    """Create JWT token for user authentication"""
    payload = {
        'user_id': user_id,
        'role': role,
        'exp': datetime.utcnow() + timedelta(days=1),
        'iat': datetime.utcnow()
    }
    return jwt.encode(payload, JWT_SECRET, algorithm='HS256')

def verify_token(token):
    """Verify JWT token or demo mock token and return payload"""
    # Support demo mock tokens created by the frontend during fast prototyping
    if token.startswith('mock_jwt_'):
        try:
            # Format: mock_jwt_<role>_<email>_<timestamp>
            parts = token.split('_', 3)
            if len(parts) >= 4:
                role = parts[2]
                email_with_timestamp = parts[3]
                email = email_with_timestamp.rsplit('_', 1)[0]
                import base64
                user_id = base64.b64encode(email.encode()).decode()[:10]
                return {'user_id': f'usr_{user_id}', 'role': role, 'email': email}
        except Exception:
            return None

    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        return payload
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None

def require_auth(f):
    """Decorator to require authentication"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return jsonify({'error': 'Missing or invalid authorization header'}), 401

        token = auth_header.split(' ')[1]
        payload = verify_token(token)

        if not payload:
            return jsonify({'error': 'Invalid or expired token'}), 401

        g.user_id = payload['user_id']
        g.user_role = payload['role']
        g.user_email = payload.get('email')
        return f(*args, **kwargs)
    return decorated_function

def require_role(required_role):
    """Decorator to require specific role"""
    def decorator(f):
        @wraps(f)
        @require_auth
        def decorated_function(*args, **kwargs):
            if g.user_role not in required_role:
                return jsonify({'error': 'Insufficient permissions'}), 403
            return f(*args, **kwargs)
        return decorated_function
    return decorator

def require_patient_own_data(f):
    """Decorator for patients to access only their own data"""
    @wraps(f)
    @require_auth
    def decorated_function(*args, **kwargs):
        if g.user_role == 'patient':
            patient_id = kwargs.get('patient_id') or request.args.get('patient_id')
            if patient_id and patient_id != g.user_id:
                return jsonify({'error': 'Access denied: Can only access own records'}), 403
        return f(*args, **kwargs)
    return decorated_function

def require_doctor_own_data(f):
    """Decorator for doctors to access only their own created records"""
    @wraps(f)
    @require_auth
    def decorated_function(*args, **kwargs):
        if g.user_role == 'doctor':
            doctor_id = kwargs.get('doctor_id') or request.args.get('doctor_id')
            if doctor_id and doctor_id != g.user_id:
                return jsonify({'error': 'Access denied: Can only access own records'}), 403
        return f(*args, **kwargs)
    return decorated_function

