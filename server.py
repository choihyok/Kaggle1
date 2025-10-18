from fastapi import FastAPI, Query, Request, Form, Cookie, Response
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
import duckdb
import os
from datetime import datetime

app = FastAPI(title="도서 검색 시스템", version="1.0.0")

# 디렉토리 생성
os.makedirs("templates", exist_ok=True)
os.makedirs("static/css", exist_ok=True)
os.makedirs("static/js", exist_ok=True)

app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

DB_PATH = "C:/Users/AZEN14X/Downloads/prac/stored-books.duckdb"
LOAN_DB_PATH = "C:/Users/AZEN14X/Downloads/prac/user-book-loans.duckdb"

# 로그인 페이지 - URL 파라미터 받기
@app.get("/login", response_class=HTMLResponse)
async def login_page(request: Request, book_id: str = None, book_title: str = None, 
                    author: str = None, publisher: str = None, redirect: str = None):
    return templates.TemplateResponse("login.html", {
        "request": request,
        "book_id": book_id,
        "book_title": book_title,
        "author": author,
        "publisher": publisher,
        "redirect": redirect
    })
# 로그인 처리 수정
@app.post("/login")
async def login(request: Request, response: Response, user_id: str = Form(...),
                book_id: str = Form(None), book_title: str = Form(None),
                author: str = Form(None), publisher: str = Form(None),
                redirect: str = Form(None)):
    try:
        conn = duckdb.connect(LOAN_DB_PATH)
        
        # 회원id 컬럼으로 사용자 확인
        user_check = conn.execute(
            "SELECT DISTINCT 회원id FROM loansBooks WHERE 회원id = ?", 
            [user_id]
        ).fetchone()
        
        if user_check:
            print(f"✅ 로그인 성공: {user_id}")
            
            # 로그인 성공 시 찜하기 항목이 있으면 추가
            if book_id and book_title:
                try:
                    conn.execute("""
                        INSERT OR REPLACE INTO user_wishlist 
                        (user_id, book_id, book_title, author, publisher, wish_date)
                        VALUES (?, ?, ?, ?, ?, ?)
                    """, [user_id, book_id, book_title, author or '', publisher or '', datetime.now()])
                    print(f"✅ 자동 찜하기 추가: {book_title}")
                except Exception as e:
                    print(f"❌ 찜하기 추가 실패: {str(e)}")
            
            conn.close()
            
            # 리다이렉트 URL 결정
            if redirect == 'wishlist':
                response = RedirectResponse(url="/?show_wishlist=true", status_code=302)
            else:
                response = RedirectResponse(url="/?show_wishlist=true", status_code=302)
                
            response.set_cookie(key="user_id", value=user_id, max_age=3600)
            return response
        else:
            conn.close()
            return templates.TemplateResponse("login.html", {
                "request": request,
                "error": "존재하지 않는 사용자 ID입니다.",
                "book_id": book_id,
                "book_title": book_title,
                "author": author,
                "publisher": publisher,
                "redirect": redirect
            })
            
    except Exception as e:
        print(f"❌ 로그인 오류: {str(e)}")
        return templates.TemplateResponse("login.html", {
            "request": request,
            "error": f"로그인 중 오류 발생: {str(e)}",
            "book_id": book_id,
            "book_title": book_title,
            "author": author,
            "publisher": publisher,
            "redirect": redirect
        })
# 로그아웃
@app.get("/logout")
async def logout(response: Response):
    response = RedirectResponse(url="/", status_code=302)
    response.delete_cookie(key="user_id")
    return response

# 찜하기 추가 (디버깅 버전)
@app.post("/api/wishlist/add")
async def add_to_wishlist(
    request: Request,
    book_id: str = Form(...),
    book_title: str = Form(...),
    author: str = Form(None),
    publisher: str = Form(None)
):
    user_id = request.cookies.get("user_id")
    
    print(f"🔍 찜하기 요청 - 사용자: {user_id}, 도서ID: {book_id}")
    print(f"📖 도서정보 - 제목: {book_title}, 저자: {author}, 출판사: {publisher}")
    
    if not user_id:
        print("❌ 로그인 필요")
        return {"success": False, "error": "로그인이 필요합니다."}
    
    try:
        conn = duckdb.connect(LOAN_DB_PATH)
        
        # 테이블 존재 확인
        tables = conn.execute("SHOW TABLES").fetchall()
        print(f"📊 데이터베이스 테이블: {tables}")
        
        # 찜하기 추가
        result = conn.execute("""
            INSERT OR REPLACE INTO user_wishlist 
            (user_id, book_id, book_title, author, publisher, wish_date)
            VALUES (?, ?, ?, ?, ?, ?)
        """, [user_id, book_id, book_title, author or '', publisher or '', datetime.now()])
        
        print(f"✅ 찜하기 성공: {result}")
        
        # 추가된 데이터 확인
        check = conn.execute(
            "SELECT * FROM user_wishlist WHERE user_id = ? AND book_id = ?",
            [user_id, book_id]
        ).fetchone()
        print(f"📝 추가된 데이터: {check}")
        
        conn.close()
        
        return {"success": True}
        
    except Exception as e:
        print(f"❌ 찜하기 오류: {str(e)}")
        import traceback
        print(f"❌ 상세 에러: {traceback.format_exc()}")
        return {"success": False, "error": str(e)}

# 찜하기 삭제
@app.post("/api/wishlist/remove")
async def remove_from_wishlist(request: Request, book_id: str = Form(...)):
    user_id = request.cookies.get("user_id")
    
    if not user_id:
        return {"success": False, "error": "로그인이 필요합니다."}
    
    try:
        conn = duckdb.connect(LOAN_DB_PATH)
        
        # 찜하기 삭제
        conn.execute(
            "DELETE FROM user_wishlist WHERE user_id = ? AND book_id = ?",
            [user_id, book_id]
        )
        
        return {"success": True}
        
    except Exception as e:
        return {"success": False, "error": str(e)}

# 나의 찜 목록 조회
@app.get("/api/wishlist")
async def get_wishlist(request: Request):
    user_id = request.cookies.get("user_id")
    
    if not user_id:
        return {"success": False, "error": "로그인이 필요합니다.", "books": []}
    
    try:
        conn = duckdb.connect(LOAN_DB_PATH)
        
        # 찜 목록 조회
        result = conn.execute("""
            SELECT book_id, book_title, author, publisher, wish_date
            FROM user_wishlist 
            WHERE user_id = ?
            ORDER BY wish_date DESC
        """, [user_id]).fetchall()
        
        books = []
        for row in result:
            books.append({
                "book_id": row[0],
                "title": row[1],
                "author": row[2],
                "publisher": row[3],
                "wish_date": row[4]
            })
        
        return {"success": True, "books": books}
        
    except Exception as e:
        return {"success": False, "error": str(e), "books": []}

# 메인 페이지 - 사용자 정보 포함
@app.get("/", response_class=HTMLResponse)
async def read_root(request: Request):
    user_id = request.cookies.get("user_id")
    return templates.TemplateResponse("index.html", {
        "request": request,
        "user_id": user_id
    })

# API 라우트 - 모든 데이터 조회
@app.get("/api/books")
async def get_all_books():
    """DuckDB에 있는 모든 도서 데이터 조회"""
    try:
        conn = duckdb.connect(DB_PATH)
        
        # storedBooks 테이블에서 모든 데이터 조회
        result = conn.execute("SELECT * FROM storedBooks").fetchall()
        columns = [desc[0] for desc in conn.description]
        
        # 모든 데이터를 리스트로 변환
        all_books = []
        for row in result:
            book_dict = {}
            for i, col in enumerate(columns):
                book_dict[col] = row[i]
            all_books.append(book_dict)
        
        conn.close()
        
        return {
            "success": True,
            "total_count": len(all_books),
            "books": all_books
        }
        
    except Exception as e:
        return {
            "success": False,
            "error": str(e),
            "total_count": 0,
            "books": []
        }


# server.py에서 장르 관련 API들을 storedBooks로 변경

@app.get("/api/genres")
async def get_genres():
    """사용 가능한 장르 목록 조회 - storedBooks 테이블 사용"""
    try:
        conn = duckdb.connect(DB_PATH)  # LOAN_DB_PATH -> DB_PATH
        result = conn.execute("SELECT DISTINCT 장르 FROM storedBooks WHERE 장르 IS NOT NULL AND 장르 != '' ORDER BY 장르").fetchall()
        genres = [row[0] for row in result]
        conn.close()
        return {"success": True, "genres": genres}
    except Exception as e:
        return {"success": False, "error": str(e), "genres": []}

@app.get("/api/subgenres")
async def get_subgenres(genre: str = Query(...)):
    """특정 장르에 대한 세부장르 목록 조회 - storedBooks 테이블 사용"""
    try:
        conn = duckdb.connect(DB_PATH)  # LOAN_DB_PATH -> DB_PATH
        result = conn.execute(
            "SELECT DISTINCT 세부장르 FROM storedBooks WHERE 장르 = ? AND 세부장르 IS NOT NULL AND 세부장르 != '' ORDER BY 세부장르", 
            [genre]
        ).fetchall()
        subgenres = [row[0] for row in result]
        conn.close()
        return {"success": True, "genre": genre, "subgenres": subgenres}
    except Exception as e:
        return {"success": False, "error": str(e), "subgenres": []}

@app.get("/api/search-by-genre")
async def search_by_genre(genre: str = Query(...), subgenre: str = Query(None)):
    """장르와 세부장르로 도서 검색 - storedBooks 테이블 사용"""
    try:
        conn = duckdb.connect(DB_PATH)  # LOAN_DB_PATH -> DB_PATH
        if subgenre:
            sql = "SELECT * FROM storedBooks WHERE 장르 = ? AND 세부장르 = ?"
            result = conn.execute(sql, [genre, subgenre]).fetchall()
        else:
            sql = "SELECT * FROM storedBooks WHERE 장르 = ?"
            result = conn.execute(sql, [genre]).fetchall()
        
        columns = [desc[0] for desc in conn.description]
        books = []
        for row in result:
            book_dict = {}
            for i, col in enumerate(columns):
                book_dict[col] = row[i]
            books.append(book_dict)
        
        conn.close()
        return {
            "success": True,
            "genre": genre,
            "subgenre": subgenre,
            "total_count": len(books),
            "books": books
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e),
            "total_count": 0,
            "books": []
        }
# server.py - search-page 라우트 확인 및 수정
@app.get("/search-page", response_class=HTMLResponse)
async def search_page(request: Request):
    """검색 전용 페이지"""
    user_id = request.cookies.get("user_id")
    return templates.TemplateResponse("search.html", {
        "request": request,
        "user_id": user_id
    })
# server.py에 loansBooks용 검색 API 추가
@app.get("/api/search-loans")
async def search_loans_books(query: str = Query(...), field: str = Query("대출도서명")):
    """loansBooks 테이블에서 도서 검색"""
    try:
        conn = duckdb.connect(LOAN_DB_PATH)
        
        if field == "대출도서명":
            sql = "SELECT * FROM loansBooks WHERE 대출도서명 LIKE ?"
            result = conn.execute(sql, [f"%{query}%"]).fetchall()
        elif field == "청구기호":
            sql = "SELECT * FROM loansBooks WHERE 청구기호 LIKE ?"
            result = conn.execute(sql, [f"%{query}%"]).fetchall()
        else:
            sql = "SELECT * FROM loansBooks WHERE 대출도서명 LIKE ?"
            result = conn.execute(sql, [f"%{query}%"]).fetchall()
        
        columns = [desc[0] for desc in conn.description]
        
        books = []
        for row in result:
            book_dict = {}
            for i, col in enumerate(columns):
                book_dict[col] = row[i]
            books.append(book_dict)
        
        conn.close()
        
        return {
            "success": True,
            "query": query,
            "field": field,
            "total_count": len(books),
            "books": books
        }
        
    except Exception as e:
        return {
            "success": False,
            "error": str(e),
            "total_count": 0,
            "books": []
        }


@app.get("/api/search")
async def search_books(query: str = Query(...), field: str = Query("일반")):
    """도서 검색 - 모든 필드에서 검색 가능"""
    try:
        conn = duckdb.connect(DB_PATH)
        
        # 일반 검색인 경우 (모든 필드에서 검색)
        if field == "일반":
            sql = """
            SELECT * FROM storedBooks 
            WHERE 등록번호 LIKE ? 
               OR 도서명 LIKE ? 
               OR 저자명 LIKE ? 
               OR 총서명 LIKE ? 
               OR 청구기호 LIKE ? 
               OR 출판사 LIKE ?
            """
            result = conn.execute(sql, [f"%{query}%", f"%{query}%", f"%{query}%", 
                                      f"%{query}%", f"%{query}%", f"%{query}%"]).fetchall()
        # 등록번호 검색일 경우 정확한 일치
        elif field == "등록번호":
            sql = f"SELECT * FROM storedBooks WHERE {field} = ?"
            result = conn.execute(sql, [query]).fetchall()
        # 다른 필드는 LIKE 검색
        else:
            sql = f"SELECT * FROM storedBooks WHERE {field} LIKE ?"
            result = conn.execute(sql, [f"%{query}%"]).fetchall()
        
        columns = [desc[0] for desc in conn.description]
        
        # 검색 결과 변환
        books = []
        for row in result:
            book_dict = {}
            for i, col in enumerate(columns):
                book_dict[col] = row[i]
            books.append(book_dict)
        
        conn.close()
        
        return {
            "success": True,
            "query": query,
            "field": field,
            "total_count": len(books),
            "books": books
        }
        
    except Exception as e:
        return {
            "success": False,
            "error": str(e),
            "total_count": 0,
            "books": []
        }

# 전체 인기도서 API
@app.get("/api/popular-books/all")
async def get_all_popular_books(limit: int = Query(10)):
    """전체 학년 인기도서 조회"""
    try:
        conn = duckdb.connect(LOAN_DB_PATH, read_only=True)
        
        # 전체 인기도서 조회
        sql = """
        SELECT 대출도서명, COUNT(*) as 대여횟수 
        FROM loansBooks 
        GROUP BY 대출도서명 
        ORDER BY 대여횟수 DESC 
        LIMIT ?
        """
        result = conn.execute(sql, [limit]).fetchall()
        
        # 전체 인기 도서 수 조회 (count >= 2인 도서들)
        total_sql = """
        SELECT COUNT(*) 
        FROM (
            SELECT 대출도서명 
            FROM loansBooks 
            GROUP BY 대출도서명 
            HAVING COUNT(*) >= 2
        ) as popular_books
        """
        total_count = conn.execute(total_sql).fetchone()[0]
        
        conn.close()
        
        # 결과 변환
        popular_books = []
        for i, row in enumerate(result):
            popular_books.append({
                "rank": i + 1,
                "title": row[0],
                "loan_count": row[1]
            })
        
        return {
            "success": True,
            "grade": "전체",
            "limit": limit,
            "total_popular_books": total_count,
            "books": popular_books
        }
        
    except Exception as e:
        print(f"❌ 전체 인기도서 조회 오류: {str(e)}")
        return {
            "success": False,
            "error": str(e),
            "total_popular_books": 0,
            "books": []
        }

# 학년별 인기도서 API
@app.get("/api/popular-books/grade/{grade_number}")
async def get_grade_popular_books(grade_number: int, limit: int = Query(10)):
    """학년별 인기도서 조회"""
    try:
        conn = duckdb.connect(LOAN_DB_PATH, read_only=True)
        
        # 학년별 인기도서 조회
        sql = """
        SELECT 대출도서명, COUNT(*) as 대여횟수 
        FROM loansBooks 
        WHERE 학년 = ? 
        GROUP BY 대출도서명 
        ORDER BY 대여횟수 DESC 
        LIMIT ?
        """
        result = conn.execute(sql, [grade_number, limit]).fetchall()
        
        # 해당 학년 전체 인기 도서 수 조회 (count >= 2인 도서들)
        total_sql = """
        SELECT COUNT(*) 
        FROM (
            SELECT 대출도서명 
            FROM loansBooks 
            WHERE 학년 = ? 
            GROUP BY 대출도서명 
            HAVING COUNT(*) >= 2
        ) as popular_books
        """
        total_count = conn.execute(total_sql, [grade_number]).fetchone()[0]
        
        conn.close()
        
        # 결과 변환
        popular_books = []
        for i, row in enumerate(result):
            popular_books.append({
                "rank": i + 1,
                "title": row[0],
                "loan_count": row[1]
            })
        
        return {
            "success": True,
            "grade": f"{grade_number}학년",
            "limit": limit,
            "total_popular_books": total_count,
            "books": popular_books
        }
        
    except Exception as e:
        print(f"❌ {grade_number}학년 인기도서 조회 오류: {str(e)}")
        return {
            "success": False,
            "error": str(e),
            "total_popular_books": 0,
            "books": []
        }
# 2025년 인기 도서 API
@app.get("/api/popular-books/2025")
async def get_2025_popular_books(limit: int = Query(10)):
    """2025년 인기 도서 조회 - loansBooks 테이블 사용"""
    try:
        conn = duckdb.connect(LOAN_DB_PATH, read_only=True)
        
        # 1. loansBooks 테이블에서 2025년 대출 데이터 조회
        query = """
        SELECT 
            대출도서명 as title,
            COUNT(*) as loan_count
        FROM loansBooks 
        WHERE 대출일자 LIKE '2025%'           -- 🔍 2025년으로 시작하는 대출일자
        GROUP BY 대출도서명                   -- 📚 도서명으로 그룹화
        ORDER BY loan_count DESC              -- 🔽 대출횟수 많은 순으로 정렬
        LIMIT ?                               -- 🎯 상위 N개 제한
        """
        
        result = conn.execute(query, (limit,)).fetchall()
        
        books = []
        for i, row in enumerate(result):
            books.append({
                'rank': i + 1,                # 🥇 1위부터 순위 부여
                'title': row[0],              # 📖 도서명 (인덱스 0)
                'loan_count': row[1]          # 🔢 대출횟수 (인덱스 1)
            })
        
        # 2. 2025년 전체 도서 수 조회
        count_query = """
        SELECT COUNT(DISTINCT 대출도서명) as total_count
        FROM loansBooks 
        WHERE 대출일자 LIKE '2025%'           -- 🔍 2025년 데이터만
        """
        total_count_result = conn.execute(count_query).fetchone()
        total_count = total_count_result[0]  # 인덱스로 접근
        
        conn.close()
        
        return {
            'success': True,
            'books': books,
            'total_count': total_count
        }
        
    except Exception as e:
        print(f"❌ 2025년 인기도서 조회 오류: {str(e)}")
        return {
            'success': False,
            'error': str(e),
            'total_count': 0,
            'books': []
        }
# 사용 가능한 학년 목록 API
@app.get("/api/available-grades")
async def get_available_grades():
    """사용 가능한 학년 목록 조회 - 간단한 버전"""
    try:
        conn = duckdb.connect(LOAN_DB_PATH, read_only=True)
        
        # 가장 간단한 쿼리로 학년 목록 조회
        sql = """
        SELECT DISTINCT 학년 
        FROM loansBooks 
        WHERE 학년 IS NOT NULL 
        ORDER BY 학년
        """
        result = conn.execute(sql).fetchall()
        
        conn.close()
        
        # 학년 데이터 변환 (간단하게)
        grades = []
        for row in result:
            if row[0] is not None:
                grades.append(int(row[0]))
        
        print(f"✅ 학년 목록: {grades}")
        
        return {
            "success": True,
            "grades": grades
        }
        
    except Exception as e:
        print(f"❌ 학년 목록 조회 오류: {str(e)}")
        return {
            "success": False,
            "error": str(e),
            "grades": [1, 2, 3, 4, 5, 6, 7, 8, 9]  # 실패시 기본값
        }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server:app", host="0.0.0.0", port=8000, reload=True)