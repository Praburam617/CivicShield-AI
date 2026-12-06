from datetime import datetime
from app import db
from app.models import User, Report, OfficerProfile, AuditLog


def login_user(client, username, password):
    return client.post('/login', data={'username': username, 'password': password}, follow_redirects=False)


def test_admin_officer_citizen_self_password_change_and_session_revocation(app):
    """Verify admin, officer, and citizen can change their own passwords safely while preserving records."""
    roles = [
        ('test_admin', 'AdminPass123!', 'NewAdmin!2026#Sec'),
        ('test_officer', 'OfficerPass123!', 'NewOfficer!2026#Sec'),
        ('test_citizen', 'CitizenPass123!', 'NewCitizen!2026#Sec'),
    ]

    with app.app_context():
        off_user = User.query.filter_by(username='test_officer').first()
        cit_user = User.query.filter_by(username='test_citizen').first()
        rep = Report(
            complaint_number='CS-2026-444001',
            user_id=cit_user.id,
            title='Assigned Case Preservation Check',
            description='Checking that officer assignments and user IDs survive password update.',
            crime_category='Theft',
            incident_date=datetime(2026, 11, 20, 10, 0),
            district='Central District',
            incident_location='Main Square',
            police_station='City Police Station',
            status='Under Investigation',
            assigned_officer_id=off_user.id,
            officer_profile_id=off_user.officer_profile.id if off_user.officer_profile else None
        )
        db.session.add(rep)
        db.session.commit()
        off_id = off_user.id
        off_profile_id = off_user.officer_profile.id

    for username, old_pw, new_pw in roles:
        c_primary = app.test_client()
        c_secondary = app.test_client()

        # Log in on two separate clients/sessions
        r1 = login_user(c_primary, username, old_pw)
        r2 = login_user(c_secondary, username, old_pw)
        assert r1.status_code == 302
        assert r2.status_code == 302

        # Verify secondary session is currently authenticated
        assert c_secondary.get('/profile').status_code == 200

        # Primary changes password
        resp_chg = c_primary.post('/profile/change-password', data={
            'current_password': old_pw,
            'new_password': new_pw,
            'confirm_new_password': new_pw
        }, follow_redirects=False)
        import re
        body = resp_chg.data.decode('utf-8', 'ignore')
        errs = re.findall(r'invalid-feedback[^>]*>(.*?)</div>', body, re.S)
        who = re.findall(r'@[\w_]+', body)
        assert resp_chg.status_code == 302, f"{username} got {resp_chg.status_code} who={who} errors={errs}"
        assert '/login' in resp_chg.headers['Location']

        # Primary session was logged out -> profile redirects to login
        assert c_primary.get('/profile', follow_redirects=False).status_code == 302

        # Secondary session is invalidated via rotated session_token
        sec_check = c_secondary.get('/profile', follow_redirects=False)
        assert sec_check.status_code == 302
        assert '/login' in sec_check.headers['Location']

        # Old password must no longer authenticate
        fail_login = login_user(c_primary, username, old_pw)
        assert fail_login.status_code == 200  # renders login form with error

        # New password works
        ok_login = login_user(c_primary, username, new_pw)
        assert ok_login.status_code == 302
        c_primary.get('/logout')

        # Verify audit log recorded event without leaking password values
        with app.app_context():
            u = User.query.filter_by(username=username).first()
            audit = AuditLog.query.filter_by(action='PASSWORD_CHANGED', user_id=u.id).first()
            assert audit is not None
            assert old_pw not in (audit.details or '')
            assert new_pw not in (audit.details or '')

    # Confirm officer ID, role, profile link, and assigned case remain untouched
    with app.app_context():
        off_after = User.query.get(off_id)
        assert off_after.role == 'officer'
        assert off_after.officer_profile.id == off_profile_id
        assigned = Report.query.filter_by(complaint_number='CS-2026-444001').first()
        assert assigned.assigned_officer_id == off_id


def test_password_change_validation_rejections(client, app):
    """Verify weak passwords, wrong current password, reuse, and mismatch are rejected."""
    login_user(client, 'test_citizen', 'CitizenPass123!')

    # 1. Wrong current password
    r_wrong = client.post('/profile/change-password', data={
        'current_password': 'WrongCurrent!99',
        'new_password': 'ValidStrong!2026#9',
        'confirm_new_password': 'ValidStrong!2026#9'
    })
    assert r_wrong.status_code == 400
    assert b'Current password is incorrect' in r_wrong.data

    # 2. Weak password (< 12 chars / missing symbol / missing uppercase)
    for weak in ['Short1!', 'alllowercase123!', 'NoNumbersHere!!', 'NoSymbols123456']:
        r_weak = client.post('/profile/change-password', data={
            'current_password': 'CitizenPass123!',
            'new_password': weak,
            'confirm_new_password': weak
        })
        assert r_weak.status_code == 400

    # 3. Confirmation mismatch
    r_mismatch = client.post('/profile/change-password', data={
        'current_password': 'CitizenPass123!',
        'new_password': 'ValidStrong!2026#9',
        'confirm_new_password': 'DifferentStrong!2026#9'
    })
    assert r_mismatch.status_code == 400
    assert b'do not match' in r_mismatch.data

    # 4. Prevent reusing current password (even if current met rules)
    r_set = client.post('/profile/change-password', data={
        'current_password': 'CitizenPass123!',
        'new_password': 'CitizenStrong!2026#',
        'confirm_new_password': 'CitizenStrong!2026#'
    })
    assert r_set.status_code == 302
    login_user(client, 'test_citizen', 'CitizenStrong!2026#')

    r_reuse = client.post('/profile/change-password', data={
        'current_password': 'CitizenStrong!2026#',
        'new_password': 'CitizenStrong!2026#',
        'confirm_new_password': 'CitizenStrong!2026#'
    })
    assert r_reuse.status_code == 400
    assert b'cannot be the same as your current password' in r_reuse.data


def test_unauthenticated_and_cross_user_password_isolation(client, app):
    """Ensure unauthenticated requests fail and users cannot inspect or change other users' passwords."""
    r_anon = client.post('/profile/change-password', data={
        'current_password': 'CitizenPass123!',
        'new_password': 'ValidStrong!2026#9',
        'confirm_new_password': 'ValidStrong!2026#9'
    }, follow_redirects=False)
    assert r_anon.status_code == 302
    assert '/login' in r_anon.headers['Location']

    # Citizen cannot hit admin reset-password endpoint
    login_user(client, 'test_citizen', 'CitizenPass123!')
    with app.app_context():
        other = User.query.filter_by(username='other_citizen').first()
        other_id = other.id
    r_forbidden = client.post(f'/admin/user/{other_id}/reset-password', data={
        'new_password': 'ValidStrong!2026#9',
        'confirm_new_password': 'ValidStrong!2026#9'
    }, follow_redirects=False)
    assert r_forbidden.status_code == 302
    client.get('/logout')

    # Admin assisted reset works cleanly for other_citizen and never exposes passwords in Manage Users
    login_user(client, 'test_admin', 'AdminPass123!')
    manage_resp = client.get('/admin/users')
    assert manage_resp.status_code == 200
    assert b'password_hash' not in manage_resp.data

    reset_resp = client.post(f'/admin/user/{other_id}/reset-password', data={
        'new_password': 'TempReset!2026#Sec',
        'confirm_new_password': 'TempReset!2026#Sec'
    }, follow_redirects=True)
    assert reset_resp.status_code == 200

    with app.app_context():
        updated_other = User.query.get(other_id)
        assert updated_other.check_password('TempReset!2026#Sec')
        assert not updated_other.check_password('OtherPass123!')
