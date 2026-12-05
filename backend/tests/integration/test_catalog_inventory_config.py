"""Integration tests for catalog, inventory, and config endpoints."""


def test_catalog_crud_and_barcode(test_client, auth_headers):
    # List products
    res = test_client.get('/api/v1/catalog/products?search=USB', headers=auth_headers)
    assert res.status_code == 200
    items = res.get_json()['data']
    assert len(items) == 1
    assert items[0]['stock_balance'] == 20.0

    # Barcode lookup
    b_res = test_client.get('/api/v1/catalog/products/barcode/8901234567890', headers=auth_headers)
    assert b_res.status_code == 200
    assert b_res.get_json()['data']['sku'] == 'ELEC-001'

    # Create product with opening stock
    c_res = test_client.post('/api/v1/catalog/products', json={
        'name': 'Power Bank',
        'sku': 'ELEC-009',
        'barcode': '8909999999999',
        'hsn_code': '85076000',
        'mrp': 1499,
        'selling_price': 1199,
        'opening_stock': 15,
    }, headers=auth_headers)
    assert c_res.status_code == 201
    new_prod = c_res.get_json()['data']
    assert new_prod['stock_balance'] == 15.0

    # Adjust stock
    adj_res = test_client.post('/api/v1/inventory/stock/adjust', json={
        'product_id': new_prod['id'],
        'qty': -2,
        'reason': 'Damaged',
    }, headers=auth_headers)
    assert adj_res.status_code == 201
    assert adj_res.get_json()['data']['new_balance'] == 13.0

    # Stock ledger
    led_res = test_client.get(f"/api/v1/inventory/stock-ledger/{new_prod['id']}", headers=auth_headers)
    assert led_res.status_code == 200
    assert len(led_res.get_json()['data']) == 2


def test_config_get_and_update(test_client, auth_headers):
    res = test_client.get('/api/v1/config', headers=auth_headers)
    assert res.status_code == 200
    data = res.get_json()['data']
    assert data['tenant']['name'] == 'Test Retail Store'

    upd = test_client.put('/api/v1/config', json={
        'name': 'Updated Retail Mart',
        'gstin': '29ABCDE1234F1Z9',
        'features': ['pos_checkout', 'gst_tax'],
    }, headers=auth_headers)
    assert upd.status_code == 200
    assert upd.get_json()['data']['tenant']['name'] == 'Updated Retail Mart'


def test_store_profiles_and_languages(test_client, auth_headers):
    # Update language across all supported languages
    for lang in ('ta', 'hi', 'ml', 'kn', 'te', 'en'):
        lang_res = test_client.put('/api/v1/config/language', json={'language': lang}, headers=auth_headers)
        assert lang_res.status_code == 200
        assert lang_res.get_json()['data']['language'] == lang

    # Unsupported language returns 400
    bad_lang = test_client.put('/api/v1/config/language', json={'language': 'fr'}, headers=auth_headers)
    assert bad_lang.status_code == 400

    # Create a new store profile while authenticated
    create_res = test_client.post('/api/v1/stores', json={
        'name': 'Chennai Branch Store',
        'gstin': '33ABCDE1234F1Z1',
        'address': 'T Nagar, Chennai',
        'language': 'ta',
    }, headers=auth_headers)
    assert create_res.status_code == 201
    created = create_res.get_json()['data']
    assert created['store']['name'] == 'Chennai Branch Store'
    assert created['store']['language'] == 'ta'
    new_store_id = created['store']['id']
    new_token = created['access_token']

    # New store starts with isolated empty catalog & its own GST slabs
    new_headers = {'Authorization': f'Bearer {new_token}'}
    prods_res = test_client.get('/api/v1/catalog/products', headers=new_headers)
    assert prods_res.status_code == 200
    assert prods_res.get_json()['data'] == []
    slabs_res = test_client.get('/api/v1/catalog/tax-slabs', headers=new_headers)
    assert len(slabs_res.get_json()['data']) == 5

    # List stores & switch back to original store (id=1)
    stores_res = test_client.get('/api/v1/stores', headers=new_headers)
    assert len(stores_res.get_json()['data']) == 2
    sw_res = test_client.post('/api/v1/stores/1/switch', headers=new_headers)
    assert sw_res.status_code == 200
    assert sw_res.get_json()['data']['store']['id'] == 1
    assert new_store_id != 1

    # Unauthenticated store creation from Login page
    anon_res = test_client.post('/api/v1/stores', json={
        'name': 'vidhyamixtures',
        'gstin': '30LJVV3130CVLJ7',
        'address': 'no.14, pachapalaym, cbe-641010',
        'phone': '+91 9884948119',
        'language': 'en',
        'email': 'chandru@store.in',
        'password': 'abcd',
    })
    assert anon_res.status_code == 201
    assert anon_res.get_json()['data']['store']['name'] == 'vidhyamixtures'
    assert anon_res.get_json()['data']['user']['email'] == 'chandru@store.in'

