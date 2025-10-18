import duckdb
import pandas as pd

CSV_PATH = r"C:\Users\AZEN14X\Downloads\prac\소장도서목록(2025.09.11.).csv"
DB_PATH = r"C:\Users\AZEN14X\Downloads\prac\stored-books.duckdb"
TABLE_NAME = "storedBooks"

# CSV 불러오기
df = pd.read_csv(CSV_PATH, encoding="utf-8")

# 새 DuckDB 생성 (기존 파일이 없어야 정상 작동)
con = duckdb.connect(DB_PATH)

# 테이블 새로 만들기
con.execute(f"CREATE TABLE {TABLE_NAME} AS SELECT * FROM df")

con.commit()
con.close()

print("✅ 새 DuckDB 데이터베이스가 생성되었습니다!")
# 나중에 storedBooks로 전환할 때 수정할 부분
# 1. DB_PATH를 LOAN_DB_PATH에서 DB_PATH로 변경
# 2. 테이블명을 loansBooks에서 storedBooks로 변경
# 3. 컬럼명을 대출도서명에서 도서명 등으로 변경