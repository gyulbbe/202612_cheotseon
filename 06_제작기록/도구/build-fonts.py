"""본문 글꼴 만들기: IBM Plex Sans KR(OFL 1.1)에서 작품에 쓰인 글자만 추리고, 예약 이름(Plex)을 쓰지 않도록 이름을 바꾼다.
사용: python build-fonts.py <@ibm/plex-sans-kr 폴더> <작품 폴더>      (pip install fonttools brotli)"""
import glob, os, shutil, sys
from fontTools import subset
from fontTools.ttLib import TTFont

src, app = sys.argv[1], sys.argv[2]
sys.stdout.reconfigure(encoding='utf-8')
text = set(' ' + ''.join(chr(c) for c in range(0x20, 0x7F)) + '·…“”‘’「」『』—–×→')
for pat in ('*.html', 'letter/*.html', 'js/*.js', 'data/*.js'):
    for f in glob.glob(os.path.join(app, pat)):
        text |= set(open(f, encoding='utf-8').read())
# 게임이 만들어 보여 주는 말(획을 잘못 그은 글자 등)에 대비해 자주 쓰는 완성형 글자를 조금 더 넣는다
common = '가각간갈감갑값강개객갱거건걸검겁것게겨격견결경계고곡곤골곰공과관광괴교구국군굴궁권귀규균귤그극근글금급긍기긴길김깊까깍깎깐깔깜깡깨꺼꺾껍꼬꼭꼴꽃꽉꾸꾼꿀꿈끄끈끊끌끔끝끼나낙낚난날남낫낭낮낯내냉너널넘넣네녀년념노녹논놀농높놓뇌누눈뉴느는늘능니님다단달닭담답당대댄더덕던덜덤덧데도독돈돌돕동돼되된두둑둘뒤드득든들등디딩따딱딸땀땅때떠떡떤떨떼또똑뚝뛰뜨뜯뜰뜻띄라락란람랑래랜량러럭런럼레려력련령례로록론롱료루류륙르른를름리린림립마막만많말맑맘맛망맞매맨머먹먼멀멈멋메며면명모목몰몸못묘무묵문물뭐미민밀밑바박반받발밝밤밥방배백버번벌범법벗베벤벽변별병보복본볼봄봉부북분불붉붓붕비빈빌빔빗빙빚빛빠빨빵빼뺨뻐뽑뿌뿐사삭산살삶삼상새색생서석선설섬성세셔소속손솔송쇼수숙순술숨숲쉬쉽스슬습승시식신실심십싸쌀쌍써썩썰쏘쏟쓰쓴쓸씨씩씬씹아악안앉않알앓암압앗았앙앞애액야약양얘어억언얻얼엄업없엇었엉엎에여역연열염영옆예옛오옥온올옮옳와완왕왜외요욕용우욱운울움웃워원월위유육윤율융은을음응의이익인일읽잃임입있잊잎자작잔잘잠잡장재쟁저적전절젊점접정젖제져조족존졸좀종좋좌죄주죽준줄중쥐즈즉증지직진질짐집징짜짝짧째쨌쩌쩍쪽찌찍찢차착찬찮참창찾채책처척천철첫청체쳐초촌총촬최추축춘출춤충취측층치친칠침칭카칸칼캐커컨컬컴컵케켜코콘콜콩쾌쿠크큰클큼키킬타탁탄탈탐탑탕태택터턱털텅테토통퇴투튀트특튼틀틈티팀팅파팎판팔패팽퍼펀펄페펴편펼평폐포폭폰표푸푹풀품풍프플피필핏하학한할함합항해핵햇했행향허험헤혀현혈협형혜호혹혼홀홍화확환활황회획횟효후훈훌훔휘휴흉흐흑흔흘흙흥흩희흰히힘'
text |= set(common)
text = {c for c in text if ord(c) >= 32}
os.makedirs(os.path.join(app, 'fonts'), exist_ok=True)
for weight, name in ((500, 'Medium'), (700, 'Bold')):
    font = TTFont(os.path.join(src, 'fonts/complete/woff2/hinted', f'IBMPlexSansKR-{name}.woff2'))
    o = subset.Options()
    o.flavor, o.hinting, o.layout_features, o.name_IDs, o.notdef_outline = 'woff2', False, ['kern', 'tnum', 'palt', 'liga'], ['*'], True
    s = subset.Subsetter(o); s.populate(text=''.join(sorted(text))); s.subset(font)
    for r in list(font['name'].names):
        if r.nameID in (1, 3, 4, 6, 16, 18, 21): r.string = {6: f'HanHoek-{name}'}.get(r.nameID, f'HanHoek {name}' if r.nameID in (3, 4, 18) else 'HanHoek')
        if r.nameID in (7,): font['name'].names.remove(r)
    font.flavor = 'woff2'
    out = os.path.join(app, 'fonts', f'hanhoek-{weight}.woff2')
    font.save(out)
    print(out, os.path.getsize(out) // 1024, 'KB', len(text), '자')
lic = open(os.path.join(src, 'LICENSE.txt'), encoding='utf-8').read()
open(os.path.join(app, 'fonts/OFL.txt'), 'w', encoding='utf-8', newline='\n').write('HanHoek: IBM Plex Sans KR에서 쓰는 글자만 추리고 이름을 바꾼 수정판입니다.\nHanHoek is a renamed subset of IBM Plex Sans KR.\n\n' + lic)
