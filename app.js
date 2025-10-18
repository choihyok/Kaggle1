// 페이지 로드 시 초기화
document.addEventListener('DOMContentLoaded', function() {
    loadTotalCount();
    setupSearchFieldListener();
    loadAllPopularBooks();
    loadGradeTabs();
    load2025PopularBooks();
    
    // 로그인 상태면 찜 목록 자동으로 보이게
    if (isLoggedIn()) {
        const wishlistSection = document.getElementById('wishlistSection');
        if (wishlistSection) {
            wishlistSection.style.display = 'block';
            loadWishlist();
        }
    }
    
    // 장르 검색 초기화 (index.html용)
    initializeIndexGenreSearch();
});

// ===============================
// 장르 검색 기능 (index.html용)
// ===============================

// index.html용 장르 검색 초기화
async function initializeIndexGenreSearch() {
    // 탭 기능 초기화
    initializeIndexTabs();
    
    // 장르 검색 폼 초기화
    await loadIndexGenres();
    setupIndexGenreSearchForm();
}

// index.html 탭 초기화
function initializeIndexTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const targetTab = this.getAttribute('data-tab');
            
            // 모든 탭 비활성화
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            // 현재 탭 활성화
            this.classList.add('active');
            const targetElement = document.getElementById(targetTab);
            if (targetElement) {
                targetElement.classList.add('active');
            }
            
            // 검색 결과 초기화
            clearIndexResults();
        });
    });
}

// index.html 장르 목록 로드
async function loadIndexGenres() {
    try {
        const response = await fetch('/api/genres');
        const data = await response.json();
        
        if (data.success) {
            populateIndexGenreSelect(data.genres);
        } else {
            console.error('장르 목록 로드 실패:', data.error);
        }
    } catch (error) {
        console.error('장르 목록 로드 중 오류:', error);
    }
}

// index.html 장르 선택지 채우기
function populateIndexGenreSelect(genres) {
    const genreSelect = document.getElementById('genreSelect');
    if (!genreSelect) return;
    
    genres.forEach(genre => {
        const option = document.createElement('option');
        option.value = genre;
        option.textContent = genre;
        genreSelect.appendChild(option);
    });
}

// index.html 장르 검색 폼 설정
function setupIndexGenreSearchForm() {
    const genreSelect = document.getElementById('genreSelect');
    const subgenreSelect = document.getElementById('subgenreSelect');
    const genreSearchForm = document.getElementById('genreSearchForm');
    const resetBtn = document.getElementById('resetGenreBtn');
    
    if (!genreSelect || !subgenreSelect || !genreSearchForm) return;
    
    // 장르 선택 변경 시
    genreSelect.addEventListener('change', function() {
        const selectedGenre = this.value;
        
        if (selectedGenre) {
            subgenreSelect.disabled = false;
            loadIndexSubgenres(selectedGenre);
        } else {
            subgenreSelect.disabled = true;
            resetIndexSubgenreSelect();
        }
    });
    
    // 장르 검색 폼 제출
    genreSearchForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const formData = new FormData(this);
        const genre = formData.get('genre');
        const subgenre = formData.get('subgenre');
        
        await performIndexGenreSearch(genre, subgenre);
    });
    
    // 초기화 버튼
    if (resetBtn) {
        resetBtn.addEventListener('click', function() {
            genreSelect.value = '';
            subgenreSelect.disabled = true;
            resetIndexSubgenreSelect();
        });
    }
}

// index.html 세부장르 목록 로드
async function loadIndexSubgenres(genre) {
    const subgenreSelect = document.getElementById('subgenreSelect');
    if (!subgenreSelect) return;
    
    resetIndexSubgenreSelect();
    
    try {
        const response = await fetch(`/api/subgenres?genre=${encodeURIComponent(genre)}`);
        const data = await response.json();
        
        if (data.success && data.subgenres.length > 0) {
            data.subgenres.forEach(subgenre => {
                const option = document.createElement('option');
                option.value = subgenre;
                option.textContent = subgenre;
                subgenreSelect.appendChild(option);
            });
        } else {
            const option = document.createElement('option');
            option.value = '';
            option.textContent = '세부장르가 없습니다';
            subgenreSelect.appendChild(option);
        }
    } catch (error) {
        console.error('세부장르 목록 로드 중 오류:', error);
    }
}

// index.html 세부장르 선택지 초기화
function resetIndexSubgenreSelect() {
    const subgenreSelect = document.getElementById('subgenreSelect');
    if (!subgenreSelect) return;
    
    while (subgenreSelect.options.length > 0) {
        subgenreSelect.remove(0);
    }
    
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = '세부장르를 선택해주세요 (선택사항)';
    subgenreSelect.appendChild(defaultOption);
}

// index.html 장르 검색 수행
async function performIndexGenreSearch(genre, subgenre) {
    const loading = document.getElementById('loading');
    const resultsContainer = document.getElementById('resultsContainer');
    const resultsTitle = document.getElementById('resultsTitle');
    const resultsCount = document.getElementById('resultsCount');
    
    loading.style.display = 'block';
    resultsContainer.innerHTML = '';
    
    try {
        let url = `/api/search-by-genre?genre=${encodeURIComponent(genre)}`;
        if (subgenre) {
            url += `&subgenre=${encodeURIComponent(subgenre)}`;
        }
        
        const response = await fetch(url);
        const data = await response.json();
        
        loading.style.display = 'none';
        
        if (data.success) {
            if (data.books.length > 0) {
                let title = '';
                if (subgenre) {
                    title = `"${genre} > ${subgenre}" 검색 결과 (${data.total_count}건)`;
                } else {
                    title = `"${genre}" 장르 검색 결과 (${data.total_count}건)`;
                }
                
                resultsTitle.textContent = title;
                resultsCount.textContent = `${data.total_count}건`;
                displayIndexGenreResults(data.books);
            } else {
                let message = '';
                if (subgenre) {
                    message = `"${genre} > ${subgenre}"에 해당하는 도서가 없습니다.`;
                } else {
                    message = `"${genre}" 장르에 해당하는 도서가 없습니다.`;
                }
                
                resultsContainer.innerHTML = `
                    <div class="error-message">
                        <h3>🔍 검색 결과가 없습니다</h3>
                        <p>${message}</p>
                        <p>다른 장르나 세부장르로 시도해보세요.</p>
                    </div>
                `;
            }
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        loading.style.display = 'none';
        resultsContainer.innerHTML = `
            <div class="error-message">
                <h3>❌ 검색 중 오류 발생</h3>
                <p>${error.message}</p>
            </div>
        `;
    }
}

// app.js에서 장르 검색 결과 표시 함수 수정

// index.html 장르 검색 결과 표시 (storedBooks용)
function displayIndexGenreResults(books) {
    const resultsContainer = document.getElementById('resultsContainer');
    
    let html = `<div class="book-list">`;
    
    books.forEach(book => {
        // book_id 생성 (등록번호 사용)
        const bookId = book.등록번호 || book.도서명 || 'unknown';
        // 특수문자 이스케이프 처리
        const safeBookTitle = (book.도서명 || '제목 없음').replace(/'/g, "\\'").replace(/"/g, '\\"');
        const safeAuthor = (book.저자명 || '').replace(/'/g, "\\'").replace(/"/g, '\\"');
        const safePublisher = (book.출판사 || '').replace(/'/g, "\\'").replace(/"/g, '\\"');
        
        html += `
            <div class="book-card">
                <div class="book-header">
                    <div class="book-title">${book.도서명 || '제목 없음'}</div>
                    <button class="btn wishlist-btn" onclick="addToWishlist('${bookId}', '${safeBookTitle}', '${safeAuthor}', '${safePublisher}')">
                        ❤️ 찜 하기
                    </button>
                </div>
                <div class="book-info">
                    <div><strong>등록번호:</strong> ${book.등록번호 || '없음'}</div>
                    <div><strong>저자:</strong> ${book.저자명 || '정보 없음'}</div>
                    <div><strong>청구기호:</strong> ${book.청구기호 || '정보 없음'}</div>
                    <div><strong>총서명:</strong> ${book.총서명 || '없음'}</div>
                    <div><strong>출판사:</strong> ${book.출판사 || '정보 없음'}</div>
                    <div><strong>장르:</strong> ${book.장르 || '정보 없음'}</div>
                    ${book.세부장르 ? `<div><strong>세부장르:</strong> ${book.세부장르}</div>` : ''}
                </div>
            </div>
        `;
    });
    
    html += `</div>`;
    resultsContainer.innerHTML = html;
}

// index.html 검색 결과 초기화
function clearIndexResults() {
    const resultsTitle = document.getElementById('resultsTitle');
    const resultsCount = document.getElementById('resultsCount');
    const resultsContainer = document.getElementById('resultsContainer');
    
    if (resultsTitle) resultsTitle.textContent = '검색 결과';
    if (resultsCount) resultsCount.textContent = '';
    if (resultsContainer) resultsContainer.innerHTML = '';
}

// ===============================
// 기존 함수들 (변경 없음)
// ===============================

// 로그인 관련 함수들
function isLoggedIn() {
    return document.querySelector('.welcome-msg') !== null;
}

function goToLogin() {
    window.location.href = '/login';
}

function logout() {
    window.location.href = '/logout';
}

// 찜 목록 보기/숨기기 토글
function viewWishlist() {
    const wishlistSection = document.getElementById('wishlistSection');
    
    if (wishlistSection.style.display === 'block') {
        wishlistSection.style.display = 'none';
    } else {
        wishlistSection.style.display = 'block';
        loadWishlist();
    }
}

function closeWishlist() {
    const wishlistSection = document.getElementById('wishlistSection');
    wishlistSection.style.display = 'none';
}

// 찜 목록 로드
async function loadWishlist() {
    const container = document.getElementById('wishlistContainer');
    
    try {
        const response = await fetch('/api/wishlist');
        const data = await response.json();
        
        if (data.success) {
            displayWishlist(data.books, container);
        } else {
            container.innerHTML = `<div class="error-message">${data.error}</div>`;
        }
    } catch (error) {
        container.innerHTML = `<div class="error-message">찜 목록을 불러오는 중 오류가 발생했습니다.</div>`;
    }
}

// 직접 찜하기 추가 함수
async function addToWishlistDirect(bookId, bookTitle, author, publisher) {
    try {
        const formData = new FormData();
        formData.append('book_id', bookId);
        formData.append('book_title', bookTitle);
        formData.append('author', author || '');
        formData.append('publisher', publisher || '');
        
        const response = await fetch('/api/wishlist/add', {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert('도서를 찜 목록에 추가했습니다! ❤️');
        } else {
            alert('찜하기 추가 중 오류 발생: ' + (data.error || '알 수 없는 오류'));
        }
    } catch (error) {
        console.error("찜하기 에러:", error);
        alert('찜하기 추가 중 오류 발생');
    }
}

// 찜 목록 표시
function displayWishlist(books, container) {
    if (books.length === 0) {
        container.innerHTML = `
            <div class="welcome-message">
                <p>아직 찜한 도서가 없습니다.</p>
                <p>도서를 검색하고 ❤️ 버튼을 눌러 찜해보세요!</p>
            </div>
        `;
        return;
    }
    
    let html = `
        <div class="book-list">
    `;
    
    books.forEach(book => {
        html += `
            <div class="book-card">
                <div class="book-header">
                    <div class="book-title">${book.title || '제목 없음'}</div>
                    <button class="btn remove-wishlist-btn" onclick="removeFromWishlist('${book.book_id}')">
                        ❌ 삭제
                    </button>
                </div>
                <div class="book-info">
                    <div><strong>저자:</strong> ${book.author || '정보 없음'}</div>
                    <div><strong>출판사:</strong> ${book.publisher || '정보 없음'}</div>
                    <div><strong>찜한 날짜:</strong> ${new Date(book.wish_date).toLocaleDateString()}</div>
                </div>
            </div>
        `;
    });
    
    html += `</div>`;
    container.innerHTML = html;
}

// 전역 변수로 임시 저장
let pendingWishlistItem = null;

// 찜하기 추가 함수 수정
async function addToWishlist(bookId, bookTitle, author, publisher) {
    console.log("🔍 찜하기 클릭:", { bookId, bookTitle, author, publisher });
    
    if (!isLoggedIn()) {
        // 비로그인 상태면 임시 저장하고 로그인 페이지로
        pendingWishlistItem = { bookId, bookTitle, author, publisher };
        
        if (confirm('로그인이 필요한 기능입니다. 로그인 페이지로 이동하시겠습니까?')) {
            // 도서 정보를 URL 파라미터로 전달
            const params = new URLSearchParams({
                book_id: bookId,
                book_title: bookTitle,
                author: author || '',
                publisher: publisher || '',
                redirect: 'wishlist'
            });
            window.location.href = `/login?${params.toString()}`;
        }
        return;
    }
    
    // 로그인 상태면 바로 찜하기 추가
    await addToWishlistDirect(bookId, bookTitle, author, publisher);
}

// 찜하기 삭제
async function removeFromWishlist(bookId) {
    try {
        const formData = new FormData();
        formData.append('book_id', bookId);
        
        const response = await fetch('/api/wishlist/remove', {
            method: 'POST',
            body: formData
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert('찜 목록에서 삭제했습니다');
            loadWishlist(); // 찜 목록 새로고침
        } else {
            alert('삭제 중 오류 발생: ' + data.error);
        }
    } catch (error) {
        alert('삭제 중 오류 발생');
    }
}

// 검색 필드 변경 시 힌트 업데이트
function setupSearchFieldListener() {
    const searchField = document.getElementById('searchField');
    const searchHint = document.getElementById('searchHint');
    const searchQuery = document.getElementById('searchQuery');
    
    searchField.addEventListener('change', function() {
        const field = this.value;
        let hint = '';
        let placeholder = '';
        
        switch(field) {
            case '일반':
                hint = '모든 필드에서 통합 검색';
                placeholder = '예: 드론, 크리스티네, 808, 두산동아...';
                break;
            case '등록번호':
                hint = '정확한 등록번호 검색';
                placeholder = '예: 0, 1, 2, 3...';
                break;
            case '도서명':
                hint = '도서 제목으로 검색';
                placeholder = '예: 드론, 과학, 고양이...';
                break;
            case '저자명':
                hint = '저자 이름으로 검색';
                placeholder = '예: 크리스티네, 이준관...';
                break;
            case '총서명':
                hint = '시리즈 이름으로 검색';
                placeholder = '예: 동화는, 프란츠...';
                break;
            case '청구기호':
                hint = '청구기호로 검색';
                placeholder = '예: 808, 843, 400...';
                break;
            case '출판사':
                hint = '출판사 이름으로 검색';
                placeholder = '예: 두산동아, 길벗...';
                break;
            default:
                hint = '검색 조건 선택';
                placeholder = '검색어를 입력하세요';
        }
        
        searchHint.textContent = hint;
        searchQuery.placeholder = placeholder;
    });
    
    // 초기값 설정
    searchField.dispatchEvent(new Event('change'));
}

// 총 도서 수 로드
async function loadTotalCount() {
    try {
        const response = await fetch('/api/books');
        const data = await response.json();
        
        if (data.success) {
            document.getElementById('total-books').textContent = `${data.total_count}권`;
        } else {
            document.getElementById('total-books').textContent = '오류';
            document.getElementById('total-books').style.color = 'red';
        }
    } catch (error) {
        document.getElementById('total-books').textContent = '연결 실패';
        document.getElementById('total-books').style.color = 'red';
    }
}

// 검색 폼 처리
document.getElementById('searchForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const formData = new FormData(this);
    const query = formData.get('query');
    const field = formData.get('field');
    
    await performSearch(query, field);
});

// 검색 수행
async function performSearch(query, field) {
    const loading = document.getElementById('loading');
    const resultsContainer = document.getElementById('resultsContainer');
    const resultsTitle = document.getElementById('resultsTitle');
    const resultsCount = document.getElementById('resultsCount');
    
    loading.style.display = 'block';
    resultsContainer.innerHTML = '';
    
    try {
        const response = await fetch(`/api/search?query=${encodeURIComponent(query)}&field=${field}`);
        const data = await response.json();
        
        loading.style.display = 'none';
        
        if (data.success) {
            if (data.books.length > 0) {
                resultsTitle.textContent = `"${query}" 검색 결과 (${data.total_count}건) - [${field}]`;
                resultsCount.textContent = `${data.total_count}건`;
                displayBooks(data.books, true);
            } else {
                resultsContainer.innerHTML = `
                    <div class="error-message">
                        <h3>🔍 검색 결과가 없습니다</h3>
                        <p>"${query}" (${field})에 대한 검색 결과가 없습니다.</p>
                        <p>다른 검색어나 검색 조건으로 시도해보세요.</p>
                    </div>
                `;
            }
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        loading.style.display = 'none';
        resultsContainer.innerHTML = `
            <div class="error-message">
                <h3>❌ 검색 중 오류 발생</h3>
                <p>${error.message}</p>
                <button onclick="loadAllBooks()" class="btn secondary">모든 도서 보기로 돌아가기</button>
            </div>
        `;
    }
}

// 모든 도서 보기
async function loadAllBooks() {
    const loading = document.getElementById('loading');
    const resultsContainer = document.getElementById('resultsContainer');
    const resultsTitle = document.getElementById('resultsTitle');
    const resultsCount = document.getElementById('resultsCount');
    
    loading.style.display = 'block';
    resultsContainer.innerHTML = '';
    
    try {
        const response = await fetch('/api/books');
        const data = await response.json();
        
        loading.style.display = 'none';
        
        if (data.success) {
            resultsTitle.textContent = `전체 도서 목록 (${data.total_count}권)`;
            resultsCount.textContent = `${data.total_count}건`;
            displayBooks(data.books, false);
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        loading.style.display = 'none';
        resultsContainer.innerHTML = `
            <div class="error-message">
                <h3>❌ 데이터 불러오기 실패</h3>
                <p>${error.message}</p>
            </div>
        `;
    }
}

// 도서 목록 표시 (접기/펼치기 기능 + 찜하기 버튼 추가)
function displayBooks(books, showCollapseControls = false) {
    const resultsContainer = document.getElementById('resultsContainer');
    
    // 기본적으로 처음 5개만 표시 (검색 결과인 경우)
    const initialDisplayCount = showCollapseControls ? 5 : books.length;
    const displayBooks = showCollapseControls ? books.slice(0, initialDisplayCount) : books;
    const hasMoreBooks = books.length > initialDisplayCount;
    
    let html = `
        <div class="book-list" id="searchResultsList">
    `;
    
    displayBooks.forEach(book => {
        // book_id 생성 (등록번호가 없으면 도서명 사용)
        const bookId = book.등록번호 || book.도서명 || 'unknown';
        // 특수문자 이스케이프 처리
        const safeBookTitle = (book.도서명 || '제목 없음').replace(/'/g, "\\'").replace(/"/g, '\\"');
        const safeAuthor = (book.저자명 || '').replace(/'/g, "\\'").replace(/"/g, '\\"');
        const safePublisher = (book.출판사 || '').replace(/'/g, "\\'").replace(/"/g, '\\"');
        
        html += `
            <div class="book-card">
                <div class="book-header">
                    <div class="book-title">${book.도서명 || '제목 없음'}</div>
                    <button class="btn wishlist-btn" onclick="addToWishlist('${bookId}', '${safeBookTitle}', '${safeAuthor}', '${safePublisher}')">
                        ❤️ 찜 하기
                    </button>
                </div>
                <div class="book-info">
                    <div><strong>등록번호:</strong> ${book.등록번호 || '없음'}</div>
                    <div><strong>저자:</strong> ${book.저자명 || '정보 없음'}</div>
                    <div><strong>청구기호:</strong> ${book.청구기호 || '정보 없음'}</div>
                    <div><strong>총서명:</strong> ${book.총서명 || '없음'}</div>
                    <div><strong>출판사:</strong> ${book.출판사 || '정보 없음'}</div>
                </div>
            </div>
        `;
    });
    
    html += `</div>`;
    
    // 접혀있는 나머지 도서들 (숨김 처리)
    if (showCollapseControls && hasMoreBooks) {
        const remainingBooks = books.slice(initialDisplayCount);
        html += `
            <div class="collapsed-books" id="collapsedBooks" style="display: none;">
        `;
        
        remainingBooks.forEach(book => {
            const bookId = book.등록번호 || book.도서명 || 'unknown';
            const safeBookTitle = (book.도서명 || '제목 없음').replace(/'/g, "\\'").replace(/"/g, '\\"');
            const safeAuthor = (book.저자명 || '').replace(/'/g, "\\'").replace(/"/g, '\\"');
            const safePublisher = (book.출판사 || '').replace(/'/g, "\\'").replace(/"/g, '\\"');
            
            html += `
                <div class="book-card">
                    <div class="book-header">
                        <div class="book-title">${book.도서명 || '제목 없음'}</div>
                        <button class="btn wishlist-btn" onclick="addToWishlist('${bookId}', '${safeBookTitle}', '${safeAuthor}', '${safePublisher}')">
                            ❤️ 찜 하기
                        </button>
                    </div>
                    <div class="book-info">
                        <div><strong>등록번호:</strong> ${book.등록번호 || '없음'}</div>
                        <div><strong>저자:</strong> ${book.저자명 || '정보 없음'}</div>
                        <div><strong>청구기호:</strong> ${book.청구기호 || '정보 없음'}</div>
                        <div><strong>총서명:</strong> ${book.총서명 || '없음'}</div>
                        <div><strong>출판사:</strong> ${book.출판사 || '정보 없음'}</div>
                    </div>
                </div>
            `;
        });
        
        html += `</div>`;
        
        // 더보기 버튼
        html += `
            <div class="load-more-section">
                <button class="btn secondary" onclick="showMoreBooks()">
                    더보기 (${remainingBooks.length}권 더 표시)
                </button>
            </div>
        `;
    }
    
    resultsContainer.innerHTML = html;
}

// 더보기 기능 (검색 결과)
function showMoreBooks() {
    const collapsedBooks = document.getElementById('collapsedBooks');
    const loadMoreSection = document.querySelector('.load-more-section');
    
    if (collapsedBooks) {
        collapsedBooks.style.display = 'block';
        loadMoreSection.style.display = 'none';
    }
}

// 전체 펼치기 기능
function expandAllBooks() {
    const collapsedBooks = document.getElementById('collapsedBooks');
    const loadMoreSection = document.querySelector('.load-more-section');
    
    if (collapsedBooks) {
        collapsedBooks.style.display = 'block';
        loadMoreSection.style.display = 'none';
    }
}

// 전체 접기 기능
function collapseAllBooks() {
    const collapsedBooks = document.getElementById('collapsedBooks');
    const loadMoreSection = document.querySelector('.load-more-section');
    
    if (collapsedBooks) {
        collapsedBooks.style.display = 'none';
        loadMoreSection.style.display = 'block';
    }
}

// 2025년 인기 도서 로드
async function load2025PopularBooks(limit = 10) {
    const container = document.getElementById('popular-books-2025');
    
    try {
        const response = await fetch(`/api/popular-books/2025?limit=${limit}`);
        const data = await response.json();
        
        if (data.success) {
            display2025PopularBooks(data.books, container, data.total_count, limit);
        } else {
            container.innerHTML = `<div class="error-message">2025년 인기도서를 불러오는 중 오류가 발생했습니다.</div>`;
        }
    } catch (error) {
        container.innerHTML = `<div class="error-message">2025년 인기도서를 불러오는 중 오류가 발생했습니다.</div>`;
    }
}

// 2025년 인기 도서 표시
function display2025PopularBooks(books, container, totalCount, currentLimit) {
    if (books.length === 0) {
        container.innerHTML = '<div class="welcome-message">2025년 대출 데이터가 없습니다.</div>';
        return;
    }
    
    let html = `
        <div class="popular-book-list">
    `;
    
    books.forEach((book) => {
        html += `
            <div class="popular-book-item">
                <div class="book-rank">${book.rank}위</div>
                <div class="book-info-compact">
                    <div class="book-title-compact">${book.title || '제목 없음'}</div>
                    <div class="book-loan-count">대여횟수: ${book.loan_count}회</div>
                </div>
            </div>
        `;
    });
    
    html += `</div>`;
    
    // 더보기 버튼
    if (totalCount > currentLimit) {
        html += `
            <div class="load-more-section">
                <button class="btn secondary" onclick="loadMore2025Books()">
                    더보기 (총 ${totalCount}권)
                </button>
            </div>
        `;
    }
    
    container.innerHTML = html;
}

// 2025년 도서 더보기
function loadMore2025Books() {
    load2025PopularBooks(1000);
}

// 전체 인기도서 로드
async function loadAllPopularBooks(limit = 10) {
    const container = document.getElementById('all-popular-books');
    
    try {
        const response = await fetch(`/api/popular-books/all?limit=${limit}`);
        const data = await response.json();
        
        if (data.success) {
            displayPopularBooks(data.books, container, data.total_popular_books, limit, 'all');
        } else {
            container.innerHTML = `<div class="error-message">인기도서를 불러오는 중 오류가 발생했습니다.</div>`;
        }
    } catch (error) {
        container.innerHTML = `<div class="error-message">인기도서를 불러오는 중 오류가 발생했습니다.</div>`;
    }
}

// 학년 탭 로드
async function loadGradeTabs() {
    const tabsContainer = document.getElementById('gradeTabs');
    
    try {
        const response = await fetch('/api/available-grades');
        const data = await response.json();
        
        if (data.success && data.grades && data.grades.length > 0) {
            let tabsHtml = '';
            data.grades.forEach(grade => {
                tabsHtml += `
                    <div class="grade-tab" 
                         onclick="selectGrade(${grade})"
                         style="padding: 10px 16px; border: 2px solid #667eea; border-radius: 20px; background: white; color: #667eea; cursor: pointer; font-weight: bold; font-size: 14px; display: inline-block; min-width: 70px; text-align: center;">
                        ${grade}학년
                    </div>
                `;
            });
            
            tabsContainer.innerHTML = tabsHtml;
            
            // 첫 번째 학년 자동 선택
            if (data.grades.length > 0) {
                const firstTab = tabsContainer.querySelector('.grade-tab');
                if (firstTab) {
                    firstTab.style.background = '#667eea';
                    firstTab.style.color = 'white';
                    firstTab.classList.add('active');
                    selectGrade(data.grades[0]);
                }
            }
        } else {
            // 실패시 강제로 1~9학년 주입
            const defaultGrades = [1, 2, 3, 4, 5, 6, 7, 8, 9];
            let tabsHtml = '';
            defaultGrades.forEach(grade => {
                tabsHtml += `
                    <div class="grade-tab" 
                         onclick="selectGrade(${grade})"
                         style="padding: 10px 16px; border: 2px solid #667eea; border-radius: 20px; background: white; color: #667eea; cursor: pointer; font-weight: bold; font-size: 14px; display: inline-block; min-width: 70px; text-align: center;">
                        ${grade}학년
                    </div>
                `;
            });
            tabsContainer.innerHTML = tabsHtml;
            
            // 첫 번째 학년 선택
            const firstTab = tabsContainer.querySelector('.grade-tab');
            if (firstTab) {
                firstTab.style.background = '#667eea';
                firstTab.style.color = 'white';
                firstTab.classList.add('active');
                selectGrade(1);
            }
        }
    } catch (error) {
        // 에러시 강제로 1~9학년 주입
        const defaultGrades = [1, 2, 3, 4, 5, 6, 7, 8, 9];
        let tabsHtml = '';
        defaultGrades.forEach(grade => {
            tabsHtml += `
                <div class="grade-tab" 
                     onclick="selectGrade(${grade})"
                     style="padding: 10px 16px; border: 2px solid #667eea; border-radius: 20px; background: white; color: #667eea; cursor: pointer; font-weight: bold; font-size: 14px; display: inline-block; min-width: 70px; text-align: center;">
                    ${grade}학년
                </div>
            `;
        });
        tabsContainer.innerHTML = tabsHtml;
        
        // 첫 번째 학년 선택
        const firstTab = tabsContainer.querySelector('.grade-tab');
        if (firstTab) {
            firstTab.style.background = '#667eea';
            firstTab.style.color = 'white';
            firstTab.classList.add('active');
            selectGrade(1);
        }
    }
}

// 학년 선택
function selectGrade(grade) {
    // 모든 탭 비활성화
    document.querySelectorAll('.grade-tab').forEach(tab => {
        tab.style.background = 'white';
        tab.style.color = '#667eea';
        tab.classList.remove('active');
    });
    
    // 선택한 탭 활성화
    event.target.style.background = '#667eea';
    event.target.style.color = 'white';
    event.target.classList.add('active');
    
    // 해당 학년 인기도서 로드
    loadGradePopularBooks(grade);
}

// 학년별 인기도서 로드
async function loadGradePopularBooks(grade, limit = 10) {
    const container = document.getElementById('grade-popular-books');
    
    try {
        const response = await fetch(`/api/popular-books/grade/${grade}?limit=${limit}`);
        const data = await response.json();
        
        if (data.success) {
            displayPopularBooks(data.books, container, data.total_popular_books, limit, 'grade', grade);
            
            // ✅ 수정된 부분: 정확한 학년 제목 업데이트
            const gradeTitle = document.querySelector('#grade-popular-books').closest('.popular-category').querySelector('.category-header h3');
            if (gradeTitle) {
                gradeTitle.textContent = `📚 ${grade}학년 인기도서 TOP ${limit}`;
            }
        } else {
            container.innerHTML = `<div class="error-message">${grade}학년 인기도서를 불러오는 중 오류가 발생했습니다.</div>`;
        }
    } catch (error) {
        container.innerHTML = `<div class="error-message">${grade}학년 인기도서를 불러오는 중 오류가 발생했습니다.</div>`;
    }
}

// 인기도서 목록 표시
function displayPopularBooks(books, container, totalCount, currentLimit, type, grade = null) {
    if (books.length === 0) {
        container.innerHTML = '<div class="welcome-message">인기도서 데이터가 없습니다.</div>';
        return;
    }
    
    let html = `
        <div class="popular-book-list">
    `;
    
    books.forEach(book => {
        html += `
            <div class="popular-book-item">
                <div class="book-rank">${book.rank}위</div>
                <div class="book-info-compact">
                    <div class="book-title-compact">${book.title}</div>
                    <div class="book-loan-count">대여횟수: ${book.loan_count}회</div>
                </div>
            </div>
        `;
    });
    
    html += `</div>`;
    
    // 더보기 버튼 (현재 제한보다 많은 도서가 있는 경우)
    if (totalCount > currentLimit) {
        html += `
            <div class="load-more-section">
                <button class="btn secondary" onclick="loadMorePopularBooks('${type}', ${grade})">
                    더보기 (총 ${totalCount}권)
                </button>
            </div>
        `;
    }
    
    container.innerHTML = html;
}

// 더보기 기능 (인기도서)
function loadMorePopularBooks(type, grade = null) {
    if (type === 'all') {
        loadAllPopularBooks(1000);
    } else if (type === 'grade') {
        loadGradePopularBooks(grade, 1000);
    }
}