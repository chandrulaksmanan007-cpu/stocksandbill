"""Integration tests for POS checkout, idempotency, hold/recall, and catalog."""


def test_checkout_idempotency_and_stock(test_client, auth_headers, test_db):
    prod_id = test_db['products'][0].id
    headers = {**auth_headers, 'X-Idempotency-Key': 'idem-key-123'}

    payload = {
        'line_items': [{'product_id': prod_id, 'qty': 2, 'unit_price': 100, 'discount_amount': 0}],
        'payment_method': 'cash',
        'payment_details': {'tendered': 300},
    }

    res1 = test_client.post('/api/v1/pos/checkout', json=payload, headers=headers)
    assert res1.status_code == 201
    sale1 = res1.get_json()['data']
    assert sale1['grand_total'] == 236.0

    # Duplicate POST with same idempotency key returns identical sale without deducting stock again
    res2 = test_client.post('/api/v1/pos/checkout', json=payload, headers=headers)
    assert res2.status_code == 201
    sale2 = res2.get_json()['data']
    assert sale2['id'] == sale1['id']

    stock_res = test_client.get(f'/api/v1/inventory/stock/{prod_id}', headers=auth_headers)
    assert stock_res.get_json()['data']['current_stock'] == 18.0


def test_hold_and_recall_routes(test_client, auth_headers, test_db):
    prod_id = test_db['products'][0].id
    hold_res = test_client.post('/api/v1/pos/hold', json={
        'line_items': [{'product_id': prod_id, 'qty': 1}],
        'hold_note': 'Phone call',
    }, headers=auth_headers)
    assert hold_res.status_code == 201
    held_id = hold_res.get_json()['data']['id']

    list_res = test_client.get('/api/v1/pos/held', headers=auth_headers)
    assert len(list_res.get_json()['data']) == 1

    recall_res = test_client.post(f'/api/v1/pos/recall/{held_id}', headers=auth_headers)
    assert recall_res.status_code == 200
    assert recall_res.get_json()['data']['status'] == 'recalled'
