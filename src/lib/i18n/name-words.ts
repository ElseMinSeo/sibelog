// 가게 이름을 띄어 읽고 영어로 바꿀 때 쓰는 낱말. 실제 가게 이름 4,333개(마포구)에 자주 나온 것으로 골랐다.
// 여기 없는 말은 소리 나는 대로 적는다. 낱말을 더하면 영어 검색(search-latin.ts)에서도 바로 쓰인다.

/** 땅 이름. 뒤에 점·역·동·구가 붙는지 보고 "Branch", "Station", "-dong", "-gu"로 바꾼다. 특별한 표기만 오른쪽에. */
export const PLACES: Record<string, string> = Object.fromEntries(
  [
    "마포 상암 연남 합정 공덕 망원 서교 성산 도화 상수 대흥 신촌 신공덕 염리 아현 용강 토정 창전 당인 구수 신수 신정 현석 노고산 동교 중동 하중",
    "서울 강남 강북 종로 명동 동대문 남대문 서대문 광화문 이태원 여의도 영등포 성수 잠실 용산 노량진 청담 압구정 을지로 북창동 삼청동 가로수길 연희 북촌 서촌",
    "부산 대구 대전 광주 인천 울산 수원 춘천 강릉 속초 전주 여수 목포 나주 남원 순천 통영 거제 진주 안동 경주 포항 천안 제주 제주도 남해 해남 강화 의정부 평양 개성 함흥 경성 한양 안면도 흑산도",
  ]
    .join(" ")
    .split(" ")
    .map((w) => [w, ""]),
)
Object.assign(PLACES, { 홍대: "Hongdae", 홍대입구: "Hongdae", 마포구청: "Mapo-gu Office", 이대: "Ewha", 건대: "Konkuk", 월드컵: "World Cup", 메세나폴리스: "Mecenatpolis" })

/** 우리말 음식·가게 낱말. 띄어쓰기만 돕고 소리 나는 대로 적는다 (국밥 → Gukbap). */
export const KOREAN_WORDS =
  "식당 국수 칼국수 갈비 숯불갈비 떡갈비 닭갈비 숯불닭갈비 곱창 막창 대창 순대 순대국 순댓국 국밥 찌개 부대찌개 순두부 두부 고기 고깃집 고깃국 숯불 돼지 소금구이 구이 꼬치 닭발 족발 보쌈 삼겹살 목살 오겹살 냉면 밀면 막국수 쫄면 라면 만두 손만두 왕만두 찐빵 김밥 떡볶이 분식 비빔밥 덮밥 볶음밥 쌈밥 솥밥 백반 밥상 도시락 삼계탕 감자탕 설렁탕 곰탕 갈비탕 추어탕 해장국 매운탕 해물탕 닭곰탕 닭볶음탕 닭도리탕 곱도리탕 백숙 닭한마리 찜닭 닭강정 통닭 불닭 닭꼬치 김치찜 아구찜 해물찜 갈비찜 갈매기 갈매기살 쭈꾸미 주꾸미 낙지 오징어 문어 꼼장어 장어 참치 연어 조개 조개구이 해물 해산물 수산 횟집 활어 물회 육회 과메기 홍어 대게 새우 전복 멸치 동태 황태 북어 아구 복어 간장게장 게장 파전 빈대떡 부침개 녹두 도토리 묵 콩나물 콩나물국밥 시래기 시락국 수제비 칼제비 떡 호떡 붕어빵 호두과자 팥빙수 빙수 전통 원조 본가 할머니 할매 이모네 아저씨 삼촌 형제 우리 우리집 고향 시골 마을 골목 시장 포구 나루 한강 바다 남산 한옥 주막 포차 실내포차 노가리 골뱅이 막걸리 소주 맥주집 대포 대폿집 선술집 솥뚜껑 가마솥 화로 화로구이 정육 정육식당 한우 한돈 회관 반점 상회 기사식당 음식점 전문점 주점 상점 제과점 식탁 부엉이산장 대감 장군 선생 명가 맛집 단골집 소문난 숙성 수제 무한리필 직화 생고기 생선 생선구이 고등어 육전 전집 철판 옛날 천국 두루치기 제육 돌솥 왕족발 매운 청춘 혼술 양념 인생 고집 별미 대박집 손칼국수 바지락 바지락칼국수 들깨 능이 버섯 샤브칼국수 김치 김치찌개 된장 청국장 쌈 한상 한끼 한정식 한식 중식 일식 양식".split(
    " ",
  )

/** 외래어·고유 상표·다른 나라 음식. 원래 철자로 적는다. */
export const ENGLISH_WORDS: Record<string, string> = {
  김치: "Kimchi", 김치찌개: "Kimchi Jjigae", 김치찜: "Kimchi Jjim", 맥주: "Beer", 할머니맥주: "Halmeoni Beer", 별관: "Annex", 본관: "Main Building",
  치킨: "Chicken", 피자: "Pizza", 파스타: "Pasta", 버거: "Burger", 햄버거: "Hamburger", 스테이크: "Steak", 샌드위치: "Sandwich", 샐러드: "Salad", 토스트: "Toast",
  타코: "Taco", 부리또: "Burrito", 케밥: "Kebab", 커리: "Curry", 카레: "Curry", 포케: "Poke", 바베큐: "Barbecue", 비비큐: "BBQ", 그릴: "Grill", 핫도그: "Hot Dog",
  리조또: "Risotto", 뇨끼: "Gnocchi", 비스트로: "Bistro", 트라토리아: "Trattoria", 오스테리아: "Osteria", 레스토랑: "Restaurant", 다이닝: "Dining", 다이너: "Diner",
  키친: "Kitchen", 테이블: "Table", 하우스: "House", 룸: "Room", 가든: "Garden", 팩토리: "Factory", 스튜디오: "Studio", 플레이스: "Place", 스테이션: "Station",
  스트리트: "Street", 빌리지: "Village", 타운: "Town", 센터: "Center", 빌딩: "Building", 타워: "Tower", 플라자: "Plaza", 스퀘어: "Square", 마켓: "Market", 푸드: "Food",
  푸드코트: "Food Court", 클럽: "Club", 라운지: "Lounge", 루프탑: "Rooftop", 펍: "Pub", 와인: "Wine", 와인바: "Wine Bar", 위스키: "Whisky", 칵테일: "Cocktail",
  비어: "Beer", 호프: "Hof", 하이볼: "Highball", 샴페인: "Champagne", 혼술바: "Honsul Bar", 스시바: "Sushi Bar", 바앤: "Bar &", 재즈: "Jazz", 뮤직: "Music", 레코드: "Record",
  카페: "Cafe", 까페: "Cafe", 커피: "Coffee", 로스터스: "Roasters", 로스터리: "Roastery", 로스팅: "Roasting", 에스프레소: "Espresso", 베이커리: "Bakery", 베이크: "Bake",
  브레드: "Bread", 케이크: "Cake", 쿠키: "Cookie", 도넛: "Donut", 도너츠: "Donuts", 마카롱: "Macaron", 와플: "Waffle", 디저트: "Dessert", 초콜릿: "Chocolate", 젤라또: "Gelato",
  아이스크림: "Ice Cream", 크로플: "Croffle", 베이글: "Bagel", 타르트: "Tart", 파이: "Pie", 브런치: "Brunch", 주스: "Juice", 티하우스: "Tea House",
  스시: "Sushi", 초밥: "Sushi", 라멘: "Ramen", 우동: "Udon", 소바: "Soba", 돈까스: "Donkatsu", 돈가스: "Donkatsu", 돈카츠: "Tonkatsu", 카츠: "Katsu", 규카츠: "Gyukatsu",
  텐동: "Tendon", 규동: "Gyudon", 이자카야: "Izakaya", 야키토리: "Yakitori", 야끼토리: "Yakitori", 오마카세: "Omakase", 사케: "Sake", 오뎅: "Oden", 타코야끼: "Takoyaki", 타코야키: "Takoyaki",
  오코노미야끼: "Okonomiyaki", 오코노미야키: "Okonomiyaki", 야끼니꾸: "Yakiniku", 야키니쿠: "Yakiniku", 샤브샤브: "Shabu-shabu", 샤브: "Shabu", 샤부샤부: "Shabu-shabu", 스키야키: "Sukiyaki",
  도쿄: "Tokyo", 동경: "Tokyo", 오사카: "Osaka", 교토: "Kyoto", 후쿠오카: "Fukuoka", 삿포로: "Sapporo", 하카타: "Hakata", 홍콩: "Hong Kong", 상하이: "Shanghai", 대만: "Taiwan", 하노이: "Hanoi",
  사이공: "Saigon", 방콕: "Bangkok", 뉴욕: "New York", 파리: "Paris", 나폴리: "Napoli", 이탈리아: "Italia", 멕시코: "Mexico", 베트남: "Vietnam", 타이: "Thai", 아시아: "Asia", 아시안: "Asian",
  양꼬치: "Lamb Skewers", 마라탕: "Malatang", 마라: "Mala", 훠궈: "Huoguo", 짬뽕: "Jjamppong", 짜장: "Jjajang", 탕수육: "Tangsuyuk", 딤섬: "Dim Sum", 쌀국수: "Rice Noodles",
  더: "The", 블루: "Blue", 레드: "Red", 블랙: "Black", 화이트: "White", 그린: "Green", 골드: "Gold", 골든: "Golden", 핑크: "Pink", 옐로우: "Yellow", 브라운: "Brown", 해피: "Happy", 굿: "Good",
  빅: "Big", 리틀: "Little", 스몰: "Small", 뉴: "New", 올드: "Old", 킹: "King", 퀸: "Queen", 파파: "Papa", 마마: "Mama", 브라더: "Brother", 브라더스: "Brothers", 프렌즈: "Friends", 패밀리: "Family",
  피플: "People", 보이: "Boy", 미스터: "Mr.", 미스: "Miss", 스타: "Star", 문: "Moon", 선데이: "Sunday", 나이트: "Night", 데이: "Day", 라이프: "Life", 스토리: "Story", 드림: "Dream", 러브: "Love", 파크: "Park",
  플러스: "Plus", 프리미엄: "Premium", 클래식: "Classic", 스페셜: "Special", 시즌: "Season", 플레이: "Play", 스포츠: "Sports", 컴퍼니: "Company", 브로스: "Bros", 셰프: "Chef", 쉐프: "Chef",
  스모크: "Smoke", 파이어: "Fire", 아일랜드: "Island", 호텔: "Hotel", 갤러리: "Gallery", 아트: "Art", 북: "Book", 랩: "Lab", 몰: "Mall", 디엠씨: "DMC", 로데오: "Rodeo", 백화점: "Department Store",
  스마일: "Smile", 에브리원: "Everyone", 에브리: "Every", 딜리버리: "Delivery", 롯데: "Lotte", 캐슬: "Castle", 푸르지오: "Prugio", 미디어: "Media", 몬스터: "Monster", 럭키: "Lucky", 스트라이크: "Strike", 더블: "Double", 라이브: "Live", 드렁킨: "Drunken", 드렁큰: "Drunken",
  그레이스: "Grace", 어거스트: "August", 모먼트: "Moment", 팬트리: "Pantry", 월드: "World", 서커스: "Circus", 그루브: "Groove", 베이커스: "Bakers", 로스트: "Roast", 비프: "Beef", 프로젝트: "Project", 후르츠: "Fruits", 바스켓: "Basket", 러스틱: "Rustic", 저스트: "Just",
  스테디: "Steady", 그랜드: "Grand", 스피릿: "Spirit", 레이지: "Lazy", 레이트: "Late", 아웃: "Out", 요거트: "Yogurt", 하프: "Half", 노트: "Note", 애프터: "After", 보스: "Boss", 디트로이트: "Detroit", 고스트: "Ghost", 스탠드: "Stand", 팬케이크: "Pancake", 커스텀: "Custom", 미드나잇: "Midnight",
  스위치: "Switch", 스윗: "Sweet", 스위트: "Sweet", 솔트: "Salt", 파트너스: "Partners", 파티: "Party", 언더그라운드: "Underground", 풋볼: "Football", 세븐틴: "Seventeen", 포레스트: "Forest", 보드게임: "Board Game", 앨리스: "Alice", 우드스탁: "Woodstock", 슈퍼: "Super", 심플: "Simple", 스페이스: "Space",
  스케줄: "Schedule", 타임즈: "Times", 봉주르: "Bonjour", 봉쥬르: "Bonjour", 베이스캠프: "Base Camp", 누들: "Noodle", 크레이지: "Crazy", 메이트: "Mate", 디스코: "Disco", 플래닛: "Planet", 바나나: "Banana", 타일랜드: "Thailand", 소울: "Soul", 트리: "Tree", 언플러그드: "Unplugged", 큐브: "Cube", 베이스먼트: "Basement",
  트래블: "Travel", 아틀란티스: "Atlantis", 소프트: "Soft", 이벤트: "Event", 히어로: "Hero", 네이처: "Nature", 스파게티: "Spaghetti", 플레이트: "Plate", 트럭: "Truck", 스낵: "Snack", 웰빙: "Well-being", 라이스: "Rice", 포크: "Pork", 베이직: "Basic", 프라이드: "Fried", 후라이드: "Fried", 매직: "Magic", 치즈: "Cheese",
  웨스턴: "Western", 센트럴: "Central", 에그: "Egg", 브루클린: "Brooklyn", 브루크린: "Brooklyn", 나이스: "Nice", 크림: "Cream", 램프: "Lamp", 베이스: "Base", 올리브: "Olive", 텍사스: "Texas", 어라운드: "Around", 토마토: "Tomato", 레몬: "Lemon", 오렌지: "Orange", 애플: "Apple", 망고: "Mango", 코코넛: "Coconut",
  밀크: "Milk", 허니: "Honey", 슈가: "Sugar", 버터: "Butter", 갈릭: "Garlic", 페퍼: "Pepper", 모닝: "Morning", 선샤인: "Sunshine", 블라썸: "Blossom", 로즈: "Rose", 플라워: "Flower", 아메리칸: "American", 차이니즈: "Chinese", 차이나: "China", 스패니쉬: "Spanish", 재팬: "Japan", 코리아: "Korea", 코리안: "Korean", 런던: "London", 스페인: "Spain",
  프렌치: "French", 그룹: "Group", 워크샵: "Workshop", 오피스: "Office", 뮤지엄: "Museum", 시네마: "Cinema", 게스트하우스: "Guesthouse", 스쿨: "School", 맥스: "Max", 마스터: "Master", 퀴진: "Cuisine", 델리: "Deli", 가스트로펍: "Gastropub", 이마트: "Emart", 멕시카나: "Mexicana",
  교촌치킨: "Kyochon Chicken", 비에이치씨: "BHC", 굽네치킨: "Goobne Chicken", 굽네: "Goobne", 네네치킨: "Nene Chicken", 처갓집양념치킨: "Cheogajip Chicken", 깐부치킨: "Kkanbu Chicken",
  푸라닭: "Puradak", 노랑통닭: "Norang Tongdak", 페리카나: "Pelicana", 맘스터치: "Mom's Touch", 버거킹: "Burger King", 맥도날드: "McDonald's", 롯데리아: "Lotteria", 써브웨이: "Subway", 서브웨이: "Subway",
  쉐이크쉑: "Shake Shack", 노브랜드버거: "No Brand Burger", 프랭크버거: "Frank Burger", 도미노피자: "Domino's Pizza", 피자헛: "Pizza Hut", 파파존스: "Papa Johns", 스타벅스: "Starbucks",
  투썸플레이스: "A Twosome Place", 이디야: "Ediya", 메가엠지씨커피: "Mega MGC Coffee", 메가커피: "Mega Coffee", 컴포즈커피: "Compose Coffee", 빽다방: "Paik's Coffee", 할리스: "Hollys", 폴바셋: "Paul Bassett",
  파리바게뜨: "Paris Baguette", 파리바게트: "Paris Baguette", 뚜레쥬르: "Tous Les Jours", 배스킨라빈스: "Baskin Robbins", 던킨도너츠: "Dunkin' Donuts", 던킨: "Dunkin'", 크리스피크림: "Krispy Kreme",
  공차: "Gong Cha", 코코이찌방야: "CoCo Ichibanya", 본죽: "Bonjuk", 한솥도시락: "Hansot Dosirak", 한솥: "Hansot", 이삭토스트: "Isaac Toast", 투다리: "Tudari", 엔에스: "NS",
}

/** 가게 이름 끝의 지점 표시. 긴 것부터 본다. */
export const BRANCH_WORDS: [suffix: string, english: string][] = [
  ["본점", "Main Branch"],
  ["직영점", "Branch"],
  ["전문점", "Jeonmunjeom"],
  ["지점", "Branch"],
  ["분점", "Branch"],
  ["점", "Branch"],
]
