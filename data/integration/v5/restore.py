"""Restore the versioned V5 snapshot using only the Python standard library."""
import argparse
import hashlib
import lzma
import os
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SNAPSHOT = HERE / 'travel-demo-v5.sqlite.xz'
EXPECTED_SHA256 = 'a98ca0a63187bb12334c29258d55af370b9a7574f90034f8d465ff4ab4de021a'


def restore(output):
    if output.exists():
        raise FileExistsError(f'Choose a new SQLite path: {output}')
    output.parent.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256()
    with tempfile.NamedTemporaryFile(dir=output.parent, prefix='restore-v5-', suffix='.sqlite', delete=False) as pending:
        staged = Path(pending.name)
        try:
            with lzma.open(SNAPSHOT, 'rb') as archive:
                while block := archive.read(1024 * 1024):
                    pending.write(block)
                    digest.update(block)
            pending.close()
            if digest.hexdigest() != EXPECTED_SHA256:
                raise ValueError('The restored SQLite file does not match the published SHA-256.')
            os.link(staged, output)
        finally:
            pending.close()
            staged.unlink(missing_ok=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('output', nargs='?', type=Path, default=HERE / 'travel-demo-v5.sqlite')
    args = cli.parse_args()
    restore(args.output)
    print(f'Restored {args.output} (SHA-256 {EXPECTED_SHA256})')
