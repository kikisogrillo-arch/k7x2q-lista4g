#!/usr/bin/env python3
"""Tiene solo i canali di uno o piu' macro gruppi (default: IT).
Uso: python3 filtra_it.py sorgente.m3u playlist-IT.m3u IT
Riconosce IT / ITALIA / ITALY in qualsiasi punto del group-title,
oppure un tvg-name che inizia con "IT:". Ignora i gruppi GLOBAL (film/serie).
Legge il file riga per riga, quindi regge anche playlist da centinaia di MB."""
import re
import sys

SEP = re.compile(r'[\s|:»>/\\•·\[\]()\-–—,]+')
GT = re.compile(r'group-title="([^"]*)"', re.I)
TN = re.compile(r'tvg-name="([^"]*)"', re.I)
PREFIX = re.compile(r'^([a-z]{2,3})\s*[:|]')
ALIAS = {"it": {"it", "italia", "italy", "italian", "italiano", "italiana"}}


def tokens(s):
    return [t for t in SEP.split(s.lower()) if t]


def keep_channel(pend, keep):
    m = GT.search(pend)
    group = tokens(m.group(1)) if m else []
    if group[:1] == ["global"]:
        return False
    if any(t in keep for t in group):
        return True
    n = TN.search(pend)
    p = PREFIX.match(n.group(1).strip().lower()) if n else None
    return bool(p and p.group(1) in keep)


def main(src, dst, keep):
    keep = {k.strip().lower() for k in keep.split(",") if k.strip()}
    for k in list(keep):
        keep |= ALIAS.get(k, set())
    tot = out_n = 0
    pend = None
    with open(src, encoding="utf-8", errors="replace") as f, \
         open(dst, "w", encoding="utf-8", newline="\n") as out:
        out.write("#EXTM3U\n")
        for raw in f:
            line = raw.strip()
            if not line:
                continue
            if line.startswith("#"):
                if line.startswith("#EXTINF"):
                    pend = line
                elif pend is not None and not line.startswith("#EXTM3U"):
                    pend += "\n" + line
                continue
            tot += 1
            if pend is not None and keep_channel(pend, keep):
                out.write(pend + "\n" + line + "\n")
                out_n += 1
            pend = None
    print(f"Canali letti: {tot} - tenuti: {out_n}")
    if out_n == 0:
        sys.exit("Nessun canale trovato: non aggiorno la playlist.")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else "IT")
