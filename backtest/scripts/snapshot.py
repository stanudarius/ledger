"""Rebuild the frozen inputs with Python 3 and duckdb, using Q1 parquet files in .research."""
import csv
import datetime as dt
import json
import pathlib
from itertools import groupby
import subprocess
import duckdb

ROOT = pathlib.Path(__file__).resolve().parents[2]
CACHE = ROOT / ".research"
DATA = ROOT / "backtest/data"
COMPANIES = {"AXP": 4962, "CAT": 18230, "GS": 886982, "XOM": 34088,
             "JNJ": 200406, "JPM": 19617, "KO": 21344, "MCD": 63908,
             "MRK": 310158, "PFE": 78003}
TAGS = {
    "income": ["NetIncomeLoss", "ProfitLoss"],
    "assets": ["Assets"], "equity": ["StockholdersEquity", "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"],
    "revenue": ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet"],
    "eps": ["EarningsPerShareDiluted"],
    "shares": ["CommonStockSharesOutstanding", "WeightedAverageNumberOfSharesOutstandingBasic", "WeightedAverageNumberOfDilutedSharesOutstanding"],
}
def save(name, rows):
    with (DATA / name).open("w") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0].keys(), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)

def filings():
    rows = []
    for year in range(2020, 2025):
        for table in ["sub", "num"]:
            path = CACHE / f"{table}{year}.parquet"
            if not path.exists():
                url = ("https://huggingface.co/datasets/syncster-data/economic-data/resolve/"
                       f"10990903244941e14a354db9882057f32968a2a7/sec/financial_statements/{table}/{year}q1.parquet")
                subprocess.run(["curl", "-fsSL", url, "-o", str(path)], check=True)
        for ticker, cik in COMPANIES.items():
            facts = duckdb.sql(f"""
              select s.adsh,s.filed,s.period,n.ddate,n.tag,cast(n.value as double)
              from '{CACHE}/sub{year}.parquet' s join '{CACHE}/num{year}.parquet' n using(adsh)
              where s.form='10-K' and cast(s.cik as int)={cik} and n.qtrs in ('0','4')
              and coalesce(n.coreg,'')='' and coalesce(n.segments,'')=''
              and n.value <> '' and n.version like 'us-gaap%' and n.uom in ('USD','shares','USD/shares')
              order by s.filed, s.adsh, n.ddate desc
            """).fetchall()
            if not facts:
                raise ValueError((year, ticker))
            for (adsh, filed, period), records in groupby(facts, key=lambda fact: fact[:3]):
                filing = list(records)
                values = {(date, tag): val for _, _, _, date, tag, val in filing}
                def pick(field, date):
                    return next((values[date,t] for t in TAGS[field] if (date,t) in values), None)
                prior = next((d for d in sorted({f[3] for f in filing}, reverse=True)
                              if int(d[:4]) == int(period[:4])-1 and pick("assets",d)), None)
                row = dict(ticker=ticker, accession=adsh, filed=filed, period=period)
                row.update({field: pick(field,period) for field in TAGS})
                row["previousRevenue"] = pick("revenue",prior)
                rows.append(row)
    save("filings.csv", rows)

def prices():
    rows = []
    for ticker in [*COMPANIES, "SPY"]:
        path = CACHE / f"{ticker}.json"
        if not path.exists():
            url = (f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}"
                   "?period1=1546300800&period2=1796083200&interval=1d&events=div%2Csplits")
            subprocess.run(["curl","-fsSL","--retry","3","-A","Mozilla/5.0",url,"-o",str(path)],check=True)
        data = json.loads(path.read_text())["chart"]["result"][0]
        quote = data["indicators"]["quote"][0]
        adj = data["indicators"]["adjclose"][0]["adjclose"]
        events = data.get("events",{})
        dividends = list(events.get("dividends",{}).values())
        splits = list(events.get("splits",{}).values())
        monthly = {}
        for i, t in enumerate(data["timestamp"]):
            date = dt.datetime.fromtimestamp(t,dt.timezone.utc).date().isoformat()
            if not "2019-12" <= date[:7] <= "2024-04" or quote["close"][i] is None: continue
            month = monthly.setdefault(date[:7], [])
            factor = 1.
            for event in splits:
                if event["date"] > t: factor *= event["numerator"]/event["denominator"]
            close = quote["close"][i]
            div = sum(d["amount"] for d in dividends if t-365*86400 < d["date"] <= t)
            month.append(dict(ticker=ticker,date=date,rawClose=close*factor,adjClose=adj[i],
                              yieldDecimal=div/close,dollarVolume=close*quote["volume"][i]))
        for month in monthly.values():
            # Prior session's signal, month-end closing auction execution.
            for label, obs in [("signal",month[-2]),("execution",month[-1])]:
                rows.append(dict(role=label,**obs,meanDollarVolume=sum(x["dollarVolume"] for x in month[:-1])/len(month[:-1])))
    save("prices.csv", rows)

if __name__ == "__main__":
    CACHE.mkdir(exist_ok=True)
    filings()
    prices()
