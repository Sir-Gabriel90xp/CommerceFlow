from decimal import Decimal

from selenium.common.exceptions import StaleElementReferenceException
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as ec
from selenium.webdriver.support.ui import Select, WebDriverWait

from pages.workspace import WorkspacePage


def amount(text):
    """CommerceFlow formats figures with the es-DO locale."""
    return Decimal("".join(c for c in text if c in "0123456789.-"))


class BusinessPage(WorkspacePage):
    CONTENT = (By.CSS_SELECTOR, ".page-content")
    DEMO_BUTTON = (By.XPATH, '//button[normalize-space(.)="Abrir negocio de demostración"]')
    ACCOUNT_BUTTON = (By.CSS_SELECTOR, 'button[aria-label="Abrir menú de cuenta"]')
    DIALOG = (By.CSS_SELECTOR, '[role="dialog"]')

    def __init__(self, browser):
        self.browser = browser
        self.wait = WebDriverWait(browser, 20, ignored_exceptions=(StaleElementReferenceException,))

    def open_demo(self):
        result = self.wait.until(ec.any_of(
            ec.element_to_be_clickable(self.DEMO_BUTTON),
            ec.element_to_be_clickable(self.ACCOUNT_BUTTON),
            ec.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="auth-form"] [role="alert"]')),
        ))
        if result.get_attribute("role") == "alert":
            raise AssertionError(f"CommerceFlow no inició sesión: {result.text}")
        if not any(button.is_displayed() for button in self.browser.find_elements(*self.DEMO_BUTTON)):
            self.click(self.ACCOUNT_BUTTON)
        self.click(self.DEMO_BUTTON)
        self.wait.until(ec.text_to_be_present_in_element(
            (By.CSS_SELECTOR, ".page-intro"), "Datos de demostración"
        ))
        self.wait.until(ec.visibility_of_element_located(self.CONTENT))

    def navigate(self, title):
        super().navigate(title)
        self.wait.until(ec.visibility_of_element_located(self.CONTENT))

    def click(self, locator):
        self.wait.until(ec.element_to_be_clickable(locator)).click()

    def button(self, label, scope="//"):
        self.click((By.XPATH, f'{scope}button[normalize-space(.)="{label}"]'))

    def fill(self, locator, value):
        field = self.wait.until(ec.element_to_be_clickable(locator))
        field.clear()
        field.send_keys(value)

    def new_record(self, **fields):
        self.click((By.CSS_SELECTOR, '[data-testid="record-add"]'))
        self.save_record(**fields)

    def save_record(self, **fields):
        for name, value in fields.items():
            self.fill((By.CSS_SELECTOR, f'[role="dialog"] input[name="{name}"]'), value)
        self.click((By.CSS_SELECTOR, '[data-testid="record-save"]'))

    def record(self, name, table="records"):
        return self.wait.until(ec.visibility_of_element_located((
            By.XPATH, f'//table[@data-testid="{table}"]//tr[td[normalize-space(.)="{name}"]]'
        )))

    def stock(self, sku, expected):
        self.navigate("Inventario")
        self.fill((By.CSS_SELECTOR, '[data-testid="record-search"]'), sku)
        self.wait.until(ec.visibility_of_element_located((
            By.XPATH, f'//table[@data-testid="records"]//tr[td[2][normalize-space(.)="{sku}"]]'
                      f'/td[4][normalize-space(.)="{expected}"]'
        )))

    def add_to_cart(self, sku, product, units):
        self.fill((By.CSS_SELECTOR, 'input[aria-label="Buscar productos"]'), sku)
        self.click((
            By.XPATH,
            f'//button[@data-testid="add-cart"][strong[normalize-space(.)="{product}"]]',
        ))
        for _ in range(units - 1):
            self.click((By.CSS_SELECTOR, 'button[aria-label="Aumentar cantidad"]'))

    def select(self, locator, text):
        def set_option(driver):
            element = driver.find_element(*locator)
            if text not in [option.text for option in Select(element).options]:
                return False
            Select(element).select_by_visible_text(text)
            return True
        self.wait.until(set_option)

    def cart_party(self, name):
        self.select((By.CSS_SELECTOR, ".cart-body > label select"), name)

    def metric(self, name):
        value = self.wait.until(ec.visibility_of_element_located((
            By.XPATH, f'//article[contains(@class,"metric")][.//span[normalize-space(.)="{name}"]]/strong'
        )))
        return amount(value.text)

    def close_dialog(self):
        self.click((By.CSS_SELECTOR, '[role="dialog"] button[aria-label="Cerrar"]'))
        self.wait.until(ec.invisibility_of_element_located(self.DIALOG))

    def download(self, directory, control, pattern):
        before = set(directory.glob(pattern))
        control()
        return self.wait.until(lambda _: next(iter(set(directory.glob(pattern)) - before), None))
