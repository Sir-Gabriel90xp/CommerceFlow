import os

import pytest
from selenium.webdriver.common.by import By

from pages.auth import AuthPage
from pages.workspace import WorkspacePage


@pytest.mark.parametrize("route", ["/", "/#inventario", "/#configuracion", "/#ventas"])
def test_visitor_receives_login(browser, base_url, route):
    page = AuthPage(browser, base_url + route)
    assert page.field("email").is_displayed()
    assert not browser.find_elements(By.CSS_SELECTOR, '[data-testid="page-title"]')


def test_registration_form(browser, base_url):
    page = AuthPage(browser, base_url)
    page.button("Crear cuenta").click()
    assert page.field("name").get_attribute("required")
    assert page.field("password").get_attribute("minlength") == "8"
    assert page.field("email").get_attribute("type") == "email"


def test_recovery_form(browser, base_url):
    page = AuthPage(browser, base_url)
    page.button("Olvidé mi contraseña").click()
    assert page.field("email").is_displayed()
    assert not browser.find_elements(By.CSS_SELECTOR, '[data-testid="auth-password"]')


def test_password_visibility(browser, base_url):
    page = AuthPage(browser, base_url)
    browser.find_element(By.CSS_SELECTOR, '[aria-label="Mostrar contraseña"]').click()
    assert page.field("password").get_attribute("type") == "text"
    browser.find_element(By.CSS_SELECTOR, '[aria-label="Ocultar contraseña"]').click()
    assert page.field("password").get_attribute("type") == "password"


@pytest.mark.parametrize("width", [375, 768, 1440])
def test_access_fits_screen(browser, base_url, width):
    browser.set_window_size(width, 910)
    AuthPage(browser, base_url)
    assert browser.execute_script("return document.documentElement.scrollWidth <= innerWidth")


def test_invalid_credentials(browser, base_url):
    if os.getenv("CF_TEST_NETWORK") != "1":
        pytest.skip("Set CF_TEST_NETWORK=1 in an authorized test environment")
    page = AuthPage(browser, base_url)
    page.login("commerceflow-qa@example.invalid", "invalid-testing-password")
    message = page.wait.until(lambda driver: driver.find_element(By.CSS_SELECTOR, '[role="alert"]'))
    assert "incorrecto" in message.text.lower()


@pytest.fixture
def admin_page(browser, base_url):
    email = os.getenv("CF_QA_EMAIL")
    password = os.getenv("CF_QA_PASSWORD")
    if not (email and password):
        pytest.skip("Requires a verified administrator of an isolated QA business")
    AuthPage(browser, base_url).login(email, password)
    return WorkspacePage(browser)


@pytest.mark.parametrize("module", ["Resumen", "Inventario", "Punto de venta", "Clientes", "Proveedores", "Compras", "Finanzas", "Configuración"])
def test_operational_navigation(admin_page, module):
    admin_page.navigate(module)


def test_inventory_validates_negative_stock(admin_page):
    admin_page.navigate("Inventario")
    dialog = admin_page.open_product()
    stock = dialog.find_element(By.NAME, "stock")
    stock.clear()
    stock.send_keys("-1")
    assert admin_page.browser.execute_script("return arguments[0].validity.rangeUnderflow", stock)
