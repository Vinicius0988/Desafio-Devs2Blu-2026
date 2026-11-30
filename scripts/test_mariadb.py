"""Executa a suíte MariaDB em um banco descartável criado a partir do SQL oficial."""
import os
from pathlib import Path
import re
import subprocess
import sys
import uuid

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "src/backend/AgroBoi"
name = "agroboi_test_" + uuid.uuid4().hex
assert re.fullmatch(r"agroboi_test_[0-9a-f]{32}", name)
host = os.environ.get("TEST_DB_HOST", "127.0.0.1")
port = int(os.environ.get("TEST_DB_PORT", "3306"))
user = os.environ.get("TEST_DB_USER", "root")
password = os.environ.get("TEST_DB_PASSWORD", "")
if not re.fullmatch(r"[A-Za-z0-9.-]+", host) or not 1 <= port <= 65535:
    raise SystemExit("Host ou porta inválidos.")
client_env = os.environ.copy()
client_env["MYSQL_PWD"] = password
client = [os.environ.get("MARIADB_CLIENT", "mysql"), "--protocol=TCP", "--host=" + host,
          "--port=" + str(port), "--user=" + user, "--batch", "--connect-timeout=5"]
def sql(statement):
    subprocess.run(client, input=statement, text=True, env=client_env, check=True)

# CREATE sem IF NOT EXISTS: nunca assumir propriedade sobre banco anterior.
sql("CREATE DATABASE `" + name + "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;")
try:
    schema = (ROOT / "banco/agroboi_mariadb.sql").read_text(encoding="utf-8-sig")
    schema = schema.replace("CREATE DATABASE IF NOT EXISTS agroboi", "CREATE DATABASE IF NOT EXISTS `" + name + "`")
    schema = schema.replace("USE agroboi;", "USE `" + name + "`;")
    sql(schema)
    env = os.environ.copy()
    env.update(AGROBOI_TEST_MARIADB="true", TEST_DB_URL=f"jdbc:mariadb://{host}:{port}/{name}",
               TEST_DB_USER=user, TEST_DB_PASSWORD=password)
    print("Banco isolado:", name, flush=True)
    wrapper = str(BACKEND / ("mvnw.cmd" if os.name == "nt" else "mvnw"))
    result = subprocess.run([wrapper, "-B", "-ntp", "-Dtest=MariaDbIntegracaoTest", "test"],
                            cwd=BACKEND, env=env)
finally:
    # Somente o banco aleatório criado por esta execução; nunca o banco agroboi.
    sql("DROP DATABASE `" + name + "`;")
    print("Banco descartável removido:", name, flush=True)
sys.exit(result.returncode)
