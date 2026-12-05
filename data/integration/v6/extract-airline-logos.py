"""Extract the 176 populated icon tiles with macOS sips, retaining their original pixels."""
import argparse
import csv
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess

HERE = Path(__file__).resolve().parent
GEOMETRY = [(1764,1362,115,137),(1692,1278,59,41),(1784,1068,109,35),(1852,1256,105,22)]


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("output",type=Path)
    cli.add_argument("sheets",nargs=4,type=Path)
    args = cli.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    for sheet,(width,height,_,_) in zip(args.sheets,GEOMETRY,strict=True):
        size=subprocess.check_output(["sips","-g","pixelWidth","-g","pixelHeight",sheet],text=True)
        if f"pixelWidth: {width}\n" not in size or f"pixelHeight: {height}\n" not in size:
            raise ValueError(f"Unexpected size or sheet order: {sheet}")

    def extract(row):
        index=int(row["sheet"])-1
        _,_,x,y=GEOMETRY[index]
        x+=209*(int(row["col"])-1)
        y+=209*(int(row["row"])-1)
        target=args.output / Path(row["asset_path"]).name
        subprocess.run(["sips","--cropToHeightWidth","112","112","--cropOffset",str(y),str(x),
                        args.sheets[index],"--out",target],stdout=subprocess.DEVNULL,check=True)

    with (HERE/"airline-catalog.csv").open(encoding="utf-8",newline="") as source:
        rows=[row for row in csv.DictReader(source) if row["asset_origin"]=="user_screenshot"]
    with ThreadPoolExecutor(max_workers=4) as workers:
        list(workers.map(extract,rows))
    print(f"Extracted {len(rows)} logo crops.")


if __name__ == "__main__":
    main()
