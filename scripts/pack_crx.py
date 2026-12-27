# -*- coding: utf-8 -*-
"""
CRX3 paketleyici: bir eklenti klasorunu imzali .crx dosyasina cevirir.
Chrome kurulu olmasina gerek duymaz; CRX3 bicimini dogrudan uretir.

Kullanim:
  python pack_crx.py --extension <klasor> --key <private.pem> --out extension.crx

Cikti olarak eklenti kimligini (extension id) yazar; CI dogrulama icin kullanir.
"""

import argparse
import hashlib
import io
import struct
import sys
import zipfile
from pathlib import Path

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.serialization import load_pem_private_key


def varint(n: int) -> bytes:
    out = bytearray()
    while True:
        b = n & 0x7F
        n >>= 7
        if n:
            out.append(b | 0x80)
        else:
            out.append(b)
            return bytes(out)


def tlv(field: int, payload: bytes) -> bytes:
    """Protobuf alanlari: tag (field<<3|2) + uzunluk + icerik (wire type 2)."""
    return bytes([(field << 3) | 2]) + varint(len(payload)) + payload


def make_zip(ext_dir: Path) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        files = sorted(p for p in ext_dir.rglob("*") if p.is_file())
        for p in files:
            arc = p.relative_to(ext_dir).as_posix()
            z.write(p, arc)
    return buf.getvalue()


def id_from_crx_id(crx_id: bytes) -> str:
    alphabet = "abcdefghijklmnop"
    return "".join(alphabet[b >> 4] + alphabet[b & 0x0F] for b in crx_id)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--extension", required=True, help="Eklenti klasoru (manifest.json iceren)")
    ap.add_argument("--key", required=True, help="PEM ozel anahtar")
    ap.add_argument("--out", required=True, help="Cikti .crx yolu")
    args = ap.parse_args()

    ext_dir = Path(args.extension)
    if not (ext_dir / "manifest.json").is_file():
        print("HATA: manifest.json bulunamadi: %s" % ext_dir, file=sys.stderr)
        return 2

    key = load_pem_private_key(Path(args.key).read_bytes(), password=None)
    pub = key.public_key().public_bytes(
        serialization.Encoding.DER,
        serialization.PublicFormat.SubjectPublicKeyInfo,
    )

    crx_id = hashlib.sha256(pub).digest()[:16]
    ext_id = id_from_crx_id(crx_id)

    # AsSignedData: field1 crx_id (bytes), field2 hash (varint, SHA256=0)
    as_signed = tlv(1, crx_id) + bytes([0x10, 0x00])

    prefix = b"Cr24" + struct.pack("<II", 3, 0)  # header_size sonra yazilacak
    signature = key.sign(
        prefix + as_signed,
        padding.PKCS1v15(),
        hashes.SHA256(),
    )

    # AsymmetricKeyProof: field1 public_key, field2 signature
    proof = tlv(1, pub) + tlv(2, signature)
    # CrxFileHeader: field2 sha256_with_rsa (repeated message)
    header = tlv(2, proof)

    data = make_zip(ext_dir)
    crx = b"Cr24" + struct.pack("<II", 3, len(header)) + header + data
    Path(args.out).write_bytes(crx)

    print(ext_id)
    return 0


if __name__ == "__main__":
    sys.exit(main())
