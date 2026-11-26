"""PostgreSQL ulanishini bosqichma-bosqich tekshiradi."""
import asyncio
import socket
import sys

from sqlalchemy.engine import make_url

from market.config import settings

url = make_url(settings.database_url)
if not url.drivername.startswith("postgresql"):
    sys.exit(f"Bu skript faqat PostgreSQL uchun (hozirgi drayver: {url.drivername}).")

host, port = url.host or "localhost", url.port or 5432
print(f"Sozlama: host={host} port={port} user={url.username} db={url.database} (parol: {'bor' if url.password else 'YOQ'})\n")

try:
    infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
except OSError as e:
    sys.exit(f"[1] Host '{host}' topilmadi: {e}\n    -> POSTGRES_HOST ni tekshiring (odatda 127.0.0.1).")
addrs = list(dict.fromkeys((i[0], i[4][0]) for i in infos))
print("[1] Manzillar:", ", ".join(f"{'IPv6' if f == socket.AF_INET6 else 'IPv4'} {a}" for f, a in addrs))

reachable, pg_ok = [], []
for fam, addr in addrs:
    label = f"{'IPv6' if fam == socket.AF_INET6 else 'IPv4'} {addr}:{port}"
    try:
        s = socket.socket(fam, socket.SOCK_STREAM); s.settimeout(4)
        s.connect((addr, port)); reachable.append(addr)
    except OSError as e:
        print(f"[2] {label}: ulanib bo'lmadi ({type(e).__name__}: {e})"); continue
    try:
        s.sendall(bytes.fromhex("0000000804d2162f"))
        r = s.recv(1)
        if r in (b"S", b"N"):
            pg_ok.append(addr); print(f"[2] {label}: PostgreSQL javob berdi (SSL {'bor' if r == b'S' else 'yoq'})")
        else:
            print(f"[2] {label}: ulanish bor, lekin bu PostgreSQL emas / javob g'alati: {r!r}")
    except OSError as e:
        print(f"[2] {label}: ulanish ochildi, lekin server uzib tashladi ({type(e).__name__}) -> bu PostgreSQL emas yoki firewall/antivirus uzmoqda")
    finally:
        s.close()

async def try_connect(addr, ssl):
    import asyncpg
    conn = await asyncpg.connect(host=addr, port=port, user=url.username, password=url.password,
                                 database=url.database, ssl=ssl, timeout=6)
    try:
        return (await conn.fetchval("select version()")).split(",")[0]
    finally:
        await conn.close()

async def main():
    works = []
    for addr in [a for _, a in addrs if a in reachable]:
        for ssl in ("disable", "prefer", "require"):
            try:
                v = await try_connect(addr, ssl)
                print(f"[3] {addr} ssl={ssl}: OK  ({v})"); works.append((addr, ssl))
            except Exception as e:
                print(f"[3] {addr} ssl={ssl}: XATO {type(e).__name__}: {str(e)[:110]}")
    return works

works = asyncio.run(main())

print("\n=== XULOSA ===")
if not reachable:
    print("PostgreSQL ga umuman ulanib bo'lmadi: xizmat ishlamayapti yoki port/host noto'g'ri.\n"
          "-> Windows'da 'Services' (services.msc) ichida 'postgresql-x64-..' ishlayotganini tekshiring; portni .env dagi POSTGRES_PORT bilan solishtiring.")
elif not pg_ok:
    print(f"Portda ({port}) nimadir bor, lekin u PostgreSQL emas yoki ulanishni uzmoqda — sizdagi xato aynan shu.\n"
          "-> Boshqa dastur shu portni band qilgan bo'lishi mumkin (PostgreSQL boshqa portda, masalan 5433). Tekshirish: `netstat -ano | findstr :%d`\n"
          "-> Yoki antivirus/firewall ulanishni uzmoqda." % port)
elif not works:
    print("PostgreSQL javob beryapti, lekin kirish muvaffaqiyatsiz: yuqoridagi [3] xatolariga qarang\n"
          "(parol/foydalanuvchi/baza nomi noto'g'ri yoki pg_hba.conf ruxsat bermayapti).")
else:
    best = works[0]
    print(f"Ishlaydigan variant: host={best[0]} ssl={best[1]}")
    if best[0] != host:
        print(f"-> .env da POSTGRES_HOST={best[0]} qiling ('{host}' IPv6 ga yo'naladigan bo'lishi mumkin).")
    if ("disable" in [s for _, s in works]) and not any(s in ("prefer", "require") for _, s in works):
        print("-> SSL bilan ulanish ishlamayapti. .env ga qo'shing:\n"
              f"   DATABASE_URL=postgresql+asyncpg://USER:PAROL@{best[0]}:{port}/{url.database}?ssl=disable\n"
              "   (paroldagi maxsus belgilar URL-kodlanishi kerak, masalan @ -> %40)")
