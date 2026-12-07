import base64
import csv
import os
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4

import pytest
from pytest_html.extras import png as pytest_html_image
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as ec

from pages.auth import AuthPage
from pages.business import BusinessPage, amount


@pytest.fixture
def login_to_demo(base_url):
    email, password = os.getenv("CF_QA_EMAIL"), os.getenv("CF_QA_PASSWORD")
    if not email or not password:
        pytest.skip("Configura CF_QA_EMAIL y CF_QA_PASSWORD para el recorrido comercial.")
    if urlsplit(base_url).hostname not in {"localhost", "127.0.0.1", "::1"}:
        pytest.fail("El recorrido comercial se ejecuta desde la instalación local.")
    def login(auth):
        auth.login(email, password)

    return login


def test_full_business(login_to_demo, browser, base_url, tmp_path, extras):
    tag = uuid4().hex[:8].upper()
    sku = f"QA-{tag}"
    product = f"Cuaderno QA {tag}"
    customer = f"Cliente QA {tag}"
    supplier = f"Proveedor QA {tag}"
    expense = f"Transporte QA {tag}"
    auth = AuthPage(browser, base_url)
    login_to_demo(auth)
    page = BusinessPage(browser)
    page.open_demo()
    evidence = Path(__file__).parents[1] / "reports" / "recorrido" / tag
    evidence.mkdir(parents=True)

    def checkpoint(name):
        print(f"Verificado: {name}", flush=True)
        image = browser.get_screenshot_as_base64()
        suffix = f"{len(extras) + 1:02d}"
        (evidence / f"paso-{suffix}.png").write_bytes(base64.b64decode(image))
        extras.append(pytest_html_image(image, name))

    page.navigate("Resumen")
    products_before = page.metric("Productos")
    assert products_before >= 2
    checkpoint("Inicio de sesión, negocio de demostración e indicadores")

    page.navigate("Finanzas")
    revenue_before = page.metric("Ingresos")
    cost_before = page.metric("Costo de mercancía")
    net_before = page.metric("Beneficio neto")

    page.navigate("Clientes")
    page.new_record(name=customer, email=f"cliente-{tag.lower()}@example.invalid", phone="8095550100")
    assert "8095550100" in page.record(customer).text
    checkpoint("Cliente creado y visible en el directorio")

    page.navigate("Proveedores")
    page.new_record(name=supplier, email=f"proveedor-{tag.lower()}@example.invalid")
    assert supplier in page.record(supplier).text
    checkpoint("Proveedor creado y visible en el directorio")

    page.navigate("Inventario")
    product_fields = dict(sku=sku, category="Papelería QA", price="100", cost="60", stock="10", minimum="10")
    page.new_record(name=product, **product_fields)
    page.stock(sku, 10)
    page.select((By.CSS_SELECTOR, 'select[aria-label="Estado del producto"]'), "Stock bajo")
    assert "Stock bajo" in page.record(product).text
    checkpoint("Producto localizado por SKU y marcado como stock bajo")
    page.click((By.CSS_SELECTOR, f'button[aria-label="Editar {product}"]'))
    stock_field = (By.CSS_SELECTOR, '[role="dialog"] input[name="stock"]')
    page.fill(stock_field, "-1")
    assert browser.execute_script(
        "return arguments[0].validity.rangeUnderflow", browser.find_element(*stock_field)
    )
    page.fill(stock_field, "10")
    page.save_record(category="Material escolar QA")
    page.wait.until(ec.invisibility_of_element_located(page.DIALOG))
    page.select((By.CSS_SELECTOR, 'select[aria-label="Estado del producto"]'), "Todos los estados")

    page.new_record(name=f"Duplicado QA {tag}", **product_fields)
    page.wait.until(ec.text_to_be_present_in_element(
        (By.CSS_SELECTOR, '[role="dialog"] [role="alert"]'), "Ya existe un registro con ese SKU"
    ))
    page.close_dialog()

    page.navigate("Compras")
    page.add_to_cart(sku, product, 5)
    assert not browser.find_element(By.CSS_SELECTOR, '[data-testid="checkout"]').is_enabled()
    page.cart_party(supplier)
    page.click((By.CSS_SELECTOR, '[data-testid="checkout"]'))
    assert "Completada" in page.record(supplier, "transactions").text
    checkpoint("Compra de cinco unidades registrada")
    page.stock(sku, 15)
    page.navigate("Proveedores")
    page.record(supplier).find_element(By.CSS_SELECTOR, ".row-title").click()
    page.wait.until(ec.text_to_be_present_in_element(page.DIALOG, "Completada"))
    page.close_dialog()

    page.navigate("Punto de venta")
    page.add_to_cart(sku, product, 2)
    page.cart_party(customer)
    page.select((By.XPATH, '//label[normalize-space(text())="Tipo de descuento"]/select'), "Porcentaje")
    page.fill((By.CSS_SELECTOR, '.cart-discount input[type="number"]'), "10")
    total = browser.find_element(By.CSS_SELECTOR, ".cart .grand-total dd").text
    assert amount(total) == 180
    page.click((By.CSS_SELECTOR, '[data-testid="checkout"]'))
    sale = page.record(customer, "transactions")
    assert "Completada" in sale.text
    sale.find_element(By.XPATH, './/button[normalize-space(.)="Comprobante"]').click()
    receipt = page.wait.until(ec.visibility_of_element_located((By.CSS_SELECTOR, ".print-receipt")))
    assert product in receipt.text and "180.00" in receipt.text
    checkpoint("Venta con descuento y comprobante de 180")
    receipt_file = page.download(tmp_path, lambda: page.button("Descargar"), "comprobante-*.txt")
    assert customer in receipt_file.read_text(encoding="utf-8")
    page.close_dialog()
    page.stock(sku, 13)

    page.navigate("Finanzas")
    page.new_record(name=expense, category="Operación QA", amount="35")
    assert amount(page.record(expense).find_elements(By.TAG_NAME, "td")[3].text) == 35
    assert page.metric("Ingresos") == revenue_before + 180
    assert page.metric("Costo de mercancía") == cost_before + 120
    assert page.metric("Beneficio neto") == net_before + 25
    csv_file = page.download(tmp_path, lambda: page.click(
        (By.CSS_SELECTOR, '[data-testid="export-sales"]')
    ), "commerceflow-ventas*.csv")
    with csv_file.open(encoding="utf-8-sig", newline="") as exported:
        row = next(row for row in csv.DictReader(exported) if row["Cliente"] == customer)
    assert Decimal(row["Total"]) == 180
    checkpoint("Gasto, ingresos, costo, beneficio y exportación CSV")

    page.navigate("Clientes")
    page.record(customer).find_element(By.CSS_SELECTOR, ".row-title").click()
    page.wait.until(ec.text_to_be_present_in_element(
        page.DIALOG, "Completada"
    ))
    page.close_dialog()

    page.navigate("Punto de venta")
    page.record(customer, "transactions").find_element(
        By.XPATH, './/button[normalize-space(.)="Cancelar"]'
    ).click()
    page.fill((By.CSS_SELECTOR, '[role="dialog"] textarea[name="reason"]'), f"Reversión QA {tag}")
    page.button("Confirmar cancelación")
    page.wait.until(lambda _: "Cancelada" in page.record(customer, "transactions").text)
    page.stock(sku, 15)
    checkpoint("Cancelación de venta y devolución de existencias")
    page.navigate("Finanzas")
    assert page.metric("Ingresos") == revenue_before
    assert page.metric("Costo de mercancía") == cost_before
    assert page.metric("Beneficio neto") == net_before - 35
    page.navigate("Resumen")
    assert page.metric("Productos") == products_before + 1

    page.navigate("Configuración")
    assert browser.find_element(By.NAME, "name").get_attribute("value")
    page.button("Equipo y permisos")
    page.wait.until(ec.text_to_be_present_in_element(
        (By.CSS_SELECTOR, ".settings-panel table"), "Administrador"
    ))
    page.button("Auditoría")
    page.fill((By.CSS_SELECTOR, 'input[aria-label="Buscar actividad"]'), tag)
    page.wait.until(ec.text_to_be_present_in_element(
        (By.CSS_SELECTOR, ".settings-panel table"), f"Reversión QA {tag}"
    ))
    checkpoint("Perfil, permisos de administrador y auditoría filtrada")

    page.click(page.ACCOUNT_BUTTON)
    page.button("Cerrar sesión")
    page.wait.until(ec.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="auth-form"]')))
    checkpoint("Cierre de sesión")
