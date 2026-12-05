"""Integration tests for Staff, Warehouse, RBAC separation, Admin DB Explorer, AI Assistant, and Network Info."""


def test_staff_warehouse_rbac_db_ai_and_network(test_client, auth_headers, test_db):
    # 1. Create Staff (admin)
    s_res = test_client.post('/api/v1/staff', json={
        'staff_name': 'Vikram Rao',
        'id_number': 'STF-101',
        'phone_number': '+91 9876543210',
        'role': 'cashier',
    }, headers=auth_headers)
    assert s_res.status_code == 201
    staff = s_res.get_json()['data']
    assert staff['staff_name'] == 'Vikram Rao'

    # 2. Checkout attributed to staff
    prod_id = test_db['products'][0].id
    sale_res = test_client.post('/api/v1/pos/checkout', json={
        'line_items': [{'product_id': prod_id, 'qty': 1}],
        'payment_method': 'cash',
        'staff_id': staff['id'],
        'staff_name': staff['staff_name'],
    }, headers=auth_headers)
    assert sale_res.status_code == 201
    assert sale_res.get_json()['data']['staff_name'] == 'Vikram Rao'

    # 3. Create Warehouse entry (admin)
    w_res = test_client.post('/api/v1/warehouse', json={
        'what': 'USB-C Bulk Box',
        'where': 'Rack A-4',
        'whom': 'TechDistributors',
        'current_stock': 120,
    }, headers=auth_headers)
    assert w_res.status_code == 201
    assert w_res.get_json()['data']['what'] == 'USB-C Bulk Box'

    # 4. Admin Database Explorer
    tbls = test_client.get('/api/v1/admin/database/tables', headers=auth_headers)
    assert tbls.status_code == 200
    rows = test_client.get('/api/v1/admin/database/tables/warehouse_entries', headers=auth_headers)
    assert rows.status_code == 200
    assert len(rows.get_json()['data']['rows']) == 1
    exp = test_client.get('/api/v1/admin/database/export', headers=auth_headers)
    assert exp.status_code == 200
    assert 'staff_members' in exp.get_json()['data']

    # 5. Admin AI Assistant
    ai_ok = test_client.post('/api/v1/admin/ai/ask', json={'question': 'Show warehouse stock'}, headers=auth_headers)
    assert ai_ok.status_code == 200
    assert 'USB-C Bulk Box' in ai_ok.get_json()['data']['answer']

    ai_guard = test_client.post('/api/v1/admin/ai/ask', json={'question': 'Who won the cricket match?'}, headers=auth_headers)
    assert ai_guard.status_code == 200
    assert 'only answer questions' in ai_guard.get_json()['data']['answer']

    # 6. Network / Cloud info
    net = test_client.get('/api/v1/system/network-info', headers=auth_headers)
    assert net.status_code == 200
    assert 'lan_url' in net.get_json()['data']

    # 7. Cashier cannot access Admin-only endpoints (RBAC separation)
    c_login = test_client.post('/api/v1/auth/login', json={'email': 'cashier@demo.com', 'password': 'cashier123'})
    c_headers = {'Authorization': f"Bearer {c_login.get_json()['data']['access_token']}"}
    assert test_client.get('/api/v1/staff', headers=c_headers).status_code == 200  # allowed for POS billing
    assert test_client.post('/api/v1/staff', json={'staff_name': 'X', 'id_number': '1', 'phone_number': '2'}, headers=c_headers).status_code == 403
    assert test_client.get('/api/v1/warehouse', headers=c_headers).status_code == 403
    assert test_client.get('/api/v1/admin/database/tables', headers=c_headers).status_code == 403
    assert test_client.post('/api/v1/admin/ai/ask', json={'question': 'sales'}, headers=c_headers).status_code == 403
