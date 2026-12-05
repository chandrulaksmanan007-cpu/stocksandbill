"""Integration tests for shift open, cash movement, sale, close, and reports."""
from datetime import date


def test_shift_lifecycle_and_reports(test_client, auth_headers, test_db):
    # Open shift
    open_res = test_client.post('/api/v1/shifts/open', json={'opening_balance': 1000}, headers=auth_headers)
    assert open_res.status_code == 201
    shift_id = open_res.get_json()['data']['id']

    # Cash in 500, cash out 200
    assert test_client.post(f'/api/v1/shifts/{shift_id}/cash-movements', json={
        'type': 'cash_in', 'amount': 500, 'reason': 'Petty cash top-up',
    }, headers=auth_headers).status_code == 201

    assert test_client.post(f'/api/v1/shifts/{shift_id}/cash-movements', json={
        'type': 'cash_out', 'amount': 200, 'reason': 'Tea & snacks',
    }, headers=auth_headers).status_code == 201

    # Cash sale of 1 item (100 + 18 GST = 118)
    prod_id = test_db['products'][0].id
    sale_res = test_client.post('/api/v1/pos/checkout', json={
        'line_items': [{'product_id': prod_id, 'qty': 1}],
        'payment_method': 'cash',
        'shift_id': shift_id,
    }, headers=auth_headers)
    assert sale_res.status_code == 201

    # Close shift: expected = 1000 + 500 - 200 + 118 = 1418
    close_res = test_client.post(f'/api/v1/shifts/{shift_id}/close', json={
        'closing_balance': 1418,
    }, headers=auth_headers)
    assert close_res.status_code == 200
    closed = close_res.get_json()['data']
    assert closed['expected_balance'] == 1418.0
    assert closed['variance'] == 0.0

    # Reports
    today = date.today().isoformat()
    daily = test_client.get(f'/api/v1/reports/daily-sales?date={today}', headers=auth_headers)
    assert daily.status_code == 200
    assert daily.get_json()['data']['total_sales'] == 118.0

    tax = test_client.get(f'/api/v1/reports/tax-summary?start_date={today}&end_date={today}', headers=auth_headers)
    assert tax.status_code == 200
    assert tax.get_json()['data']['grand_total_tax'] == 18.0

    shift_rep = test_client.get(f'/api/v1/reports/shift-summary/{shift_id}', headers=auth_headers)
    assert shift_rep.status_code == 200
    assert shift_rep.get_json()['data']['cash_sales'] == 118.0
