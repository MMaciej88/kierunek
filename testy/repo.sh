#!/bin/sh
# Szybka kontrola przed publikacją: wersja i CSP, sekrety, adresy e-mail.
cd "$(dirname "$0")/.." || exit 1
blad=0
node testy/przygotuj.js --sprawdz || blad=1
if git grep -nIE 'AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30}|AIza[0-9A-Za-z_-]{30}|BEGIN [A-Z ]*PRIVATE KEY'; then echo "✗ możliwy sekret w plikach"; blad=1; else echo "✓ brak sekretów w plikach"; fi
if git grep -nIhoE '[A-Za-z0-9._+-]+@[A-Za-z0-9-]+\.[A-Za-z.]+' | grep -v 'users.noreply.github.com'; then echo "✗ adres e-mail w plikach"; blad=1; else echo "✓ brak prywatnych adresów w plikach"; fi
if git log --format='%ae%n%ce' | grep -v 'noreply'; then echo "✗ prywatny adres w commitach"; blad=1; else echo "✓ commity z adresem noreply"; fi
exit $blad
