"""Integration tests for auth routes."""


def test_login_and_me(test_client, auth_headers):
    res = test_client.get('/api/v1/auth/me', headers=auth_headers)
    assert res.status_code == 200
    body = res.get_json()
    assert body['success'] is True
    assert body['data']['email'] == 'admin@demo.com'
    assert body['data']['role'] == 'admin'


def test_invalid_login(test_client):
    res = test_client.post('/api/v1/auth/login', json={
        'email': 'admin@demo.com',
        'password': 'wrongpassword',
    })
    assert res.status_code == 401
    assert res.get_json()['success'] is False


def test_register_new_tenant_and_user(test_client):
    res = test_client.post('/api/v1/auth/register', json={
        'email': 'owner@newstore.in',
        'password': 'secret123',
        'full_name': 'New Owner',
        'role': 'admin',
        'tenant_name': 'New Store',
    })
    assert res.status_code == 201
    assert res.get_json()['data']['email'] == 'owner@newstore.in'
