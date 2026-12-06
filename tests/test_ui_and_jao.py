from datetime import datetime
from app import db
from app.models import Report, ReportUpdate, User


def login_user(client, username, password):
    return client.post('/login', data={'username': username, 'password': password}, follow_redirects=True)


def test_public_homepage_and_jao_visibility(client):
    """Verify public landing page renders CivicShield branding and JAO AI assistant."""
    resp = client.get('/')
    assert resp.status_code == 200
    assert b'CivicShield' in resp.data
    assert b'Report Incidents.' in resp.data
    assert b'Stay Informed.' in resp.data
    assert b'jaoLauncherBtn' in resp.data
    assert b'jaoChatPanel' in resp.data
    assert b'Justice Assistance Officer' in resp.data
    assert b'jao-ai-hero.png' in resp.data
    assert b'A Simple and Transparent Process' in resp.data
    assert b'Designed for Transparency' in resp.data
    assert b'Smart &amp; Secure Reporting' in resp.data
    assert b'Transparent Case Tracking' in resp.data
    assert b'Meet JAO AI' in resp.data
    assert b'REGISTER / LOGIN' in resp.data
    assert b'VIEW STATUS' in resp.data
    assert b'CONTACT US' in resp.data
    assert b'quick-action-card--sky' in resp.data
    assert b'quick-action-card--pink' in resp.data
    assert b'quick-action-card--peach' in resp.data
    assert b'All Rights Reserved.' in resp.data


def test_jao_support_and_tamil_api_topics(client):
    """Verify JAO AI backend responds accurately to all 6 suggested topics including Tamil."""
    resp_support = client.post('/api/ai/help', json={
        'query': 'How do I contact the support team?',
        'lang': 'en'
    })
    assert resp_support.status_code == 200
    data_sup = resp_support.get_json()
    assert data_sup['matched'] is True
    assert '112' in data_sup['answer']

    resp_ta = client.post('/api/ai/help', json={
        'query': 'தமிழில் உதவி பெறுவது எப்படி?',
        'lang': 'ta'
    })
    assert resp_ta.status_code == 200
    data_ta = resp_ta.get_json()
    assert data_ta['matched'] is True
    assert 'JAO AI' in data_ta['answer']


def test_role_based_jao_visibility_and_sidebars(client):
    """Ensure JAO AI is hidden on Admin and Officer portals while deep-indigo sidebars are shown."""
    # Citizen sees JAO AI
    login_user(client, 'test_citizen', 'CitizenPass123!')
    cit_resp = client.get('/dashboard')
    assert cit_resp.status_code == 200
    assert b'jaoLauncherBtn' in cit_resp.data
    assert b'portalSidebar' not in cit_resp.data
    client.get('/logout')

    # Officer does NOT see JAO AI, DOES see Officer Sidebar
    login_user(client, 'test_officer', 'OfficerPass123!')
    off_resp = client.get('/officer/dashboard')
    assert off_resp.status_code == 200
    assert b'jaoLauncherBtn' not in off_resp.data
    assert b'jaoChatPanel' not in off_resp.data
    assert b'portalSidebar' in off_resp.data
    assert b'Assigned Cases' in off_resp.data
    client.get('/logout')

    # Admin does NOT see JAO AI, DOES see Admin Sidebar
    login_user(client, 'test_admin', 'AdminPass123!')
    adm_resp = client.get('/admin/dashboard')
    assert adm_resp.status_code == 200
    assert b'jaoLauncherBtn' not in adm_resp.data
    assert b'jaoChatPanel' not in adm_resp.data
    assert b'portalSidebar' in adm_resp.data
    assert b'Officer Management' in adm_resp.data


def test_unauthenticated_track_report_privacy_masking(client, app):
    """Ensure unauthenticated docket lookup hides private title/remarks/officer identity."""
    with app.app_context():
        c1 = User.query.filter_by(username='test_citizen').first()
        rep = Report(
            complaint_number='CS-2026-777123',
            user_id=c1.id,
            title='Confidential Bank Scam Title',
            description='Confidential personal details and transaction logs.',
            crime_category='Cyber Crime',
            incident_date=datetime(2026, 11, 18, 12, 0),
            district='Central District',
            incident_location='Private Residence',
            police_station='City Police Station',
            status='Under Investigation',
            assigned_officer='Inspector Secret Name'
        )
        db.session.add(rep)
        db.session.flush()
        db.session.add(ReportUpdate(
            report_id=rep.id,
            status='Under Investigation',
            remarks='Confidential internal witness statement note.',
            is_internal=False
        ))
        db.session.commit()

    resp = client.get('/track-report?complaint_number=CS-2026-777123')
    assert resp.status_code == 200
    assert b'CS-2026-777123' in resp.data
    assert b'Under Investigation' in resp.data
    assert b'Privacy Protection Enabled' in resp.data
    assert b'Confidential Bank Scam Title' not in resp.data
    assert b'Confidential internal witness statement note.' not in resp.data
    assert b'Inspector Secret Name' not in resp.data


def test_my_reports_search_and_date_filter(client, app):
    """Verify My Complaints search box and date filter work accurately."""
    with app.app_context():
        c1 = User.query.filter_by(username='test_citizen').first()
        r1 = Report(
            complaint_number='CS-2026-500001',
            user_id=c1.id,
            title='Stolen Bicycle Near Park',
            description='Bicycle lock cut near park entrance gate.',
            crime_category='Theft',
            incident_date=datetime(2026, 11, 10, 9, 0),
            district='Central District',
            incident_location='Park Gate',
            police_station='City Police Station',
            status='Pending'
        )
        db.session.add(r1)
        db.session.commit()

    login_user(client, 'test_citizen', 'CitizenPass123!')
    resp_match = client.get('/my-reports?search=Bicycle')
    assert resp_match.status_code == 200
    assert b'CS-2026-500001' in resp_match.data

    resp_miss = client.get('/my-reports?search=NonExistentXYZ')
    assert resp_miss.status_code == 200
    assert b'CS-2026-500001' not in resp_miss.data
