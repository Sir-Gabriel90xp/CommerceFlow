"""Run the commercial walkthrough with visible Chrome and a local report."""
import os
import subprocess
import sys
from getpass import getpass
from pathlib import Path

if __name__ == "__main__":
    environment = os.environ.copy()
    environment.setdefault("CF_BASE_URL", "http://localhost:3000")
    if not environment.get("CF_QA_EMAIL"):
        environment["CF_QA_EMAIL"] = input("Correo de la cuenta de prueba confirmada: ").strip()
    if not environment.get("CF_QA_PASSWORD"):
        environment["CF_QA_PASSWORD"] = getpass("Contraseña de la cuenta de prueba: ")
    if not environment["CF_QA_EMAIL"] or not environment["CF_QA_PASSWORD"]:
        sys.exit("Se necesita una cuenta de prueba confirmada.")

    sys.exit(subprocess.call(
        [sys.executable, "-m", "pytest", "-v", "-s", "--tb=short", "--visible",
         "tests/test_full_business.py", "tests/test_auth.py",
         "-k", "not operational_navigation and not inventory_validates_negative_stock and not invalid_credentials",
         "--html=reports/reporte-completo.html", "--self-contained-html"],
        cwd=Path(__file__).resolve().parent,
        env=environment,
    ))
