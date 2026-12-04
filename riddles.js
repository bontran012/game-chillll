// =========================================================================
// KHO TÀNG 110 CÂU ĐỐ CHUẨN XÁC, TRONG SÁNG - THẦY CÚ MÈO TRI THỨC
// - 35 Câu Đố Dân Gian Việt Nam (truyền thống, văn minh, không tục tĩu)
// - 35 Câu Đố Mẹo & Chơi Chữ Vui Nhộn (thông minh, logic, lành mạnh)
// - 25 Câu Đố Toán Học & Tư Duy Logic (chặt chẽ, chuẩn xác)
// - 15 Câu Hỏi Tri Thức Đại Học Duy Tân (đã kiểm chứng số liệu chính thức)
// =========================================================================

export const RIDDLE_BANK = [
  // ====================================================
  // 1. 🎋 CÂU ĐỐ DÂN GIAN VIỆT NAM (35 CÂU)
  // ====================================================
  {
    id: "dg_01",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Con gì đầu dê, mình ốc?",
    options: ["Con dốc", "Con ốc sên", "Con dê núi", "Con trâu rừng"],
    answer: 0,
    acceptedAnswers: ["con doc", "doc", "cai doc"],
    explanation: "Đố chữ dân gian kinh điển: đầu chữ 'dê' là D, ghép với mình chữ 'ốc' thành chữ DỐC (con dốc)!",
    hint: "Ghép chữ cái đầu của 'dê' với vần 'ốc'!"
  },
  {
    id: "dg_02",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Trùng trục như con chó thui,\nChín mắt, chín mũi, chín đuôi, chín đầu?\n(Là con gì?)",
    options: ["Con chó thui chín", "Con rồng chín đầu", "Đàn chó chín con", "Con rắn chín đuôi"],
    answer: 0,
    acceptedAnswers: ["con cho thui", "cho thui", "con cho chin", "cho chin"],
    explanation: "Chơi chữ đồng âm tiếng Việt: 'chín' ở đây là đã nướng/thui chín chứ không phải số 9!",
    hint: "Chú ý từ đồng âm 'chín' (số 9 và nấu chín)!"
  },
  {
    id: "dg_03",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Vừa bằng hạt đỗ,\nĂn cỗ cả làng?\n(Là con gì?)",
    options: ["Con ruồi", "Con kiến lửa", "Con muỗi", "Con ve sầu"],
    answer: 0,
    acceptedAnswers: ["con ruoi", "ruoi"],
    explanation: "Con ruồi bé như hạt đỗ nhưng mâm cỗ nào trong làng nó cũng bay vào đậu!",
    hint: "Loài côn trùng nhỏ hay bay quanh mâm thức ăn!"
  },
  {
    id: "dg_04",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Thân em xưa ở bụi tre,\nMùa đông xếp lại, mùa hè mở ra?\n(Là cái gì?)",
    options: ["Cái quạt giấy (quạt nan)", "Chiếc chiếu trúc", "Đôi đũa tre", "Cái nón lá"],
    answer: 0,
    acceptedAnswers: ["cai quat", "quat nan", "quat giay", "quat tre", "quat"],
    explanation: "Quạt nan/quạt giấy làm từ nan tre: mùa hè nóng thì xòe ra quạt mát, mùa đông lạnh thì gấp cất đi!",
    hint: "Vật dụng làm từ tre dùng để tạo gió mát ngày hè!"
  },
  {
    id: "dg_05",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Cày trên đồng ruộng trắng phau,\nKhát xuống uống nước giếng sâu đen ngòm?\n(Là cái gì?)",
    options: ["Cây bút mực (ngòi bút viết)", "Con trâu cày ruộng", "Cái gầu tát nước", "Cây cọ quét vôi"],
    answer: 0,
    acceptedAnswers: ["but muc", "cay but", "but may", "cay viet", "but"],
    explanation: "'Đồng ruộng trắng phau' là trang giấy trắng, 'giếng sâu đen ngòm' là lọ mực, còn vật 'cày' lên giấy là cây bút mực!",
    hint: "Đồ dùng học tập quen thuộc khi viết chữ lên giấy!"
  },
  {
    id: "dg_06",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Dài một thước mà bước không qua?\n(Là cái gì?)",
    options: ["Cái bóng của chính mình", "Cây cầu tre", "Sợi dây thừng", "Con mương nhỏ"],
    answer: 0,
    acceptedAnswers: ["cai bong", "bong cua minh", "bong", "bong nguoi"],
    explanation: "Cái bóng luôn dịch chuyển theo từng bước chân bạn nên không thể nào bước qua nó được!",
    hint: "Thứ luôn đi theo bạn dưới ánh mặt trời hoặc ánh đèn!"
  },
  {
    id: "dg_07",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Da cóc mà bọc trứng gà,\nBổ ra thơm phức, cả nhà muốn ăn?\n(Là quả gì?)",
    options: ["Quả mít", "Quả mãng cầu", "Quả ổi", "Quả bưởi"],
    answer: 0,
    acceptedAnswers: ["qua mit", "trai mit", "mit"],
    explanation: "Quả mít vỏ gai sần sùi như da cóc, bên trong múi mít vàng ươm thơm ngọt như lòng đỏ trứng gà!",
    hint: "Loại quả mùa hè vỏ gai, nhiều múi vàng rất thơm!"
  },
  {
    id: "dg_08",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Không sơn mà đỏ, không gõ mà kêu,\nKhông khêu mà sáng, không quạt mà bay?\n(Là 4 sự vật thiên nhiên nào?)",
    options: ["Mặt trời, tiếng sấm, đom đóm, gió mây", "Hoa phượng, tiếng trống, ngọn nến, con diều", "Lửa bếp, cái chuông, bóng đèn, cánh chim", "Núi lửa, thác nước, sao băng, chiếc lá"],
    answer: 0,
    acceptedAnswers: ["mat troi sam dom dom gio", "mat troi", "sam", "dom dom", "gio"],
    explanation: "Bốn hiện tượng tự nhiên: Mặt trời tự đỏ, sấm tự vang, đom đóm tự phát sáng và gió mây tự bay!",
    hint: "Cả bốn đều là hiện tượng tự nhiên ngoài trời!"
  },
  {
    id: "dg_09",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Một mẹ mà đẻ trăm con,\nNuôi nấng vuông tròn, chết lại theo nhau?\n(Là vật gì?)",
    options: ["Bao diêm và que diêm", "Quả lựu", "Bắp ngô", "Tổ ong"],
    answer: 0,
    acceptedAnswers: ["bao diem", "hop diem", "que diem", "diem"],
    explanation: "Bao diêm vuông vắn chứa hàng chục que diêm xếp đều nhau; khi đem quẹt lửa thì lần lượt cháy hết!",
    hint: "Vật dụng tạo lửa quen thuộc có hộp giấy nhỏ chứa nhiều que gỗ!"
  },
  {
    id: "dg_10",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Đi thì đứng, đứng thì ngã?\n(Là phương tiện gì?)",
    options: ["Chiếc xe đạp", "Chiếc xích lô", "Con thuyền buồm", "Chiếc xe buýt"],
    answer: 0,
    acceptedAnswers: ["xe dap", "chiec xe dap"],
    explanation: "Chiếc xe đạp 2 bánh: khi đạp chạy ('đi') thì đứng thẳng thăng bằng, dừng lại ('đứng') không chống chân thì ngã!",
    hint: "Phương tiện 2 bánh quen thuộc của học sinh, sinh viên!"
  },
  {
    id: "dg_11",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Hai cô nằm nghỉ hai phòng,\nNgày thì mở cửa, đêm phòng đóng then?\n(Là bộ phận nào trên cơ thể?)",
    options: ["Đôi mắt", "Đôi tai", "Hai lỗ mũi", "Đôi bàn tay"],
    answer: 0,
    acceptedAnswers: ["doi mat", "mat", "hai mat", "cap mat"],
    explanation: "Đôi mắt: ban ngày thức thì mở mắt nhìn đời, ban đêm đi ngủ thì nhắm lại nghỉ ngơi!",
    hint: "'Cửa sổ tâm hồn' trên gương mặt!"
  },
  {
    id: "dg_12",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Chặt không đứt, bứt không rời,\nPhơi không khô, đốt không cháy?\n(Là thứ gì?)",
    options: ["Nước", "Thanh sắt", "Sợi dây xích", "Tảng đá"],
    answer: 0,
    acceptedAnswers: ["nuoc", "dong nuoc", "nuoc song"],
    explanation: "Nước! Chém vào nước nước lại liền, không thể bứt đứt, không cháy được và phơi nắng thì bay hơi chứ không khô thành chất rắn!",
    hint: "Chất lỏng thiết yếu cho mọi sự sống trên Trái Đất!"
  },
  {
    id: "dg_13",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Sông gì không có nước, núi gì không có cây,\nThành phố không có người, đường không có xe chạy?\n(Là cái gì?)",
    options: ["Tấm bản đồ", "Sa mạc Sahara", "Bức tranh phong cảnh", "Mặt Trăng"],
    answer: 0,
    acceptedAnswers: ["ban do", "tam ban do"],
    explanation: "Trên bản đồ có vẽ sông, núi, đường sá và thành phố nhưng tất cả chỉ là ký hiệu và nét vẽ!",
    hint: "Dụng cụ học tập quen thuộc trong môn Địa lý!"
  },
  {
    id: "dg_14",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Cầu gì không bắc qua sông,\nKhông cần sắt thép mà cong bảy màu?",
    options: ["Cầu vồng", "Cầu Rồng", "Cầu Vàng", "Cầu treo"],
    answer: 0,
    acceptedAnswers: ["cau vong"],
    explanation: "Cầu vồng xuất hiện khi ánh sáng mặt trời tán sắc qua giọt mưa tạo thành dải cung 7 sắc rực rỡ!",
    hint: "Thường xuất hiện trên bầu trời sau cơn mưa có nắng!"
  },
  {
    id: "dg_15",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Áo xanh mà mặc bên ngoài,\nBên trong áo trắng, ăn hoài thấy thơm?\n(Hạt gì ở quê hương Việt Nam?)",
    options: ["Hạt lúa / hạt gạo", "Hạt đậu đen", "Hạt vừng", "Hạt tiêu"],
    answer: 0,
    acceptedAnswers: ["hat lua", "hat gao", "cay lua", "lua"],
    explanation: "Hạt lúa non vỏ ngoài màu xanh (khi chín chuyển vàng), xát lớp vỏ trấu đi bên trong là hạt gạo trắng ngần thơm dẻo!",
    hint: "Lương thực chính nuôi sống người Việt từ ngàn đời nay!"
  },
  {
    id: "dg_16",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Bốn chân mà chẳng biết đi,\nQuanh năm đứng đó nâng niu sách đèn?\n(Là đồ vật gì?)",
    options: ["Cái bàn học", "Con ngựa gỗ", "Cái thang tre", "Chiếc xe kéo"],
    answer: 0,
    acceptedAnswers: ["cai ban", "ban hoc", "ban"],
    explanation: "Cái bàn có 4 chân vững chãi đứng yên một chỗ để nâng đỡ sách vở, đèn học cho chúng ta mỗi ngày!",
    hint: "Đồ nội thất không thể thiếu trong góc học tập!"
  },
  {
    id: "dg_17",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Con gì áo giáp tám chân,\nHai càng kẹp chặt, bước ngang dọc bờ?",
    options: ["Con cua", "Con rùa", "Con tôm", "Con nhện"],
    answer: 0,
    acceptedAnswers: ["con cua", "cua", "cua dong", "cua bien"],
    explanation: "Con cua có mai cứng như áo giáp, 8 chân (8 cẳng), 2 càng to khỏe và đặc trưng là bò ngang!",
    hint: "Loài giáp xác nổi tiếng với dáng đi ngang!"
  },
  {
    id: "dg_18",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Mình tròn lông mịn vàng ươm,\nSáng ra cất tiếng gáy vang xóm làng?\n(Khi lớn lên là con gì?)",
    options: ["Con gà trống", "Con vịt bầu", "Con chim sẻ", "Con công"],
    answer: 0,
    acceptedAnswers: ["con ga trong", "ga trong", "con ga"],
    explanation: "Gà con có bộ lông tơ vàng mịn, lớn lên thành chú gà trống oai vệ cất tiếng gáy báo bình minh mỗi sáng!",
    hint: "'Đồng hồ báo thức' tự nhiên ở làng quê Việt Nam!"
  },
  {
    id: "dg_19",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Hoa gì mọc ở dưới bùn,\nGần bùn mà chẳng hôi tanh mùi bùn?",
    options: ["Hoa sen", "Hoa súng", "Hoa bèo", "Hoa lục bình"],
    answer: 0,
    acceptedAnswers: ["hoa sen", "sen", "bong sen"],
    explanation: "Câu ca dao bất hủ ca ngợi hoa sen: 'Trong đầm gì đẹp bằng sen... Gần bùn mà chẳng hôi tanh mùi bùn'!",
    hint: "Loài hoa tượng trưng cho sự thanh cao của Việt Nam!"
  },
  {
    id: "dg_20",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Mùa xuân mặc áo xanh non,\nMùa hè áo đỏ rực tròn sân trường?\n(Là cây gì?)",
    options: ["Cây phượng vĩ", "Cây bàng", "Cây xà cừ", "Cây bằng lăng"],
    answer: 0,
    acceptedAnswers: ["cay phuong", "phuong vi", "hoa phuong"],
    explanation: "Cây phượng vĩ — loài cây gắn liền với tuổi học trò, cứ vào mùa hè là nở hoa đỏ rực cả góc sân trường!",
    hint: "Loài hoa màu đỏ báo hiệu mùa thi và kỳ nghỉ hè!"
  },
  {
    id: "dg_21",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Không chân không cánh mà bay,\nKhi vui trắng muốt, khi buồn đen thui?\n(Là gì trên bầu trời?)",
    options: ["Đám mây", "Cơn gió", "Cánh diều", "Sương mù"],
    answer: 0,
    acceptedAnswers: ["dam may", "may", "may troi"],
    explanation: "Đám mây trôi lững lờ trên bầu trời: trời quang thì mây trắng xốp, sắp mưa giông thì mây chuyển xám đen!",
    hint: "Bay lơ lửng trên bầu trời và mang theo những cơn mưa!"
  },
  {
    id: "dg_22",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Có mặt mà chẳng có đầu,\nCó kim mà chẳng biết khâu bao giờ?\n(Là đồ vật gì?)",
    options: ["Cái đồng hồ", "Cái la bàn", "Chiếc gương soi", "Cái cân đĩa"],
    answer: 0,
    acceptedAnswers: ["dong ho", "cai dong ho"],
    explanation: "Chiếc đồng hồ có mặt số và kim giờ, kim phút, kim giây quay đều đặn suốt ngày đêm nhưng không dùng để khâu vá!",
    hint: "Vật dụng giúp bạn xem giờ mỗi ngày!"
  },
  {
    id: "dg_23",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Có răng mà chẳng biết nhai,\nGiúp em chải tóc sớm mai gọn gàng?\n(Là vật gì?)",
    options: ["Cái lược", "Cái cưa", "Cái cào cỏ", "Khóa kéo"],
    answer: 0,
    acceptedAnswers: ["cai luoc", "luoc", "luoc chai toc"],
    explanation: "Chiếc lược có hàng răng đều tăm tắp giúp chải mái tóc suôn mượt gọn gàng mỗi sáng!",
    hint: "Vật dụng cá nhân dùng để chải tóc!"
  },
  {
    id: "dg_24",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Con gì mang cả ngôi nhà trên lưng,\nBước đi chậm rãi ngập ngừng sớm hôm?",
    options: ["Con ốc sên (hoặc con rùa)", "Con nhím", "Con cua", "Con tê tê"],
    answer: 0,
    acceptedAnswers: ["oc sen", "con oc sen", "con rua", "rua"],
    explanation: "Con ốc sên (và con rùa) luôn mang chiếc vỏ/mai như ngôi nhà nhỏ trên lưng và di chuyển rất chậm rãi!",
    hint: "Loài vật nổi tiếng đi chậm và rụt đầu vào vỏ khi gặp nguy hiểm!"
  },
  {
    id: "dg_25",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Quả gì vỏ ngoài xanh rờn,\nBổ ra ruột đỏ, hạt đen đầy mình?",
    options: ["Quả dưa hấu", "Quả thanh long ruột đỏ", "Quả gấc", "Quả cà chua"],
    answer: 0,
    acceptedAnswers: ["dua hau", "qua dua hau", "trai dua hau"],
    explanation: "Quả dưa hấu gắn liền với sự tích Mai An Tiêm: vỏ xanh sẫm, ruột đỏ tươi ngọt mát và nhiều hạt đen!",
    hint: "Loại quả giải nhiệt mùa hè gắn với truyền thuyết Mai An Tiêm!"
  },
  {
    id: "dg_26",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Quả gì tên gọi thật sang,\nBên trong năm cánh sao vàng lung linh?",
    options: ["Quả khế", "Quả cam", "Quả chanh", "Quả táo"],
    answer: 0,
    acceptedAnswers: ["qua khe", "trai khe", "khe"],
    explanation: "Quả khế khi cắt ngang lát sẽ hiện ra hình ngôi sao 5 cánh tuyệt đẹp, gắn với truyện cổ tích 'Ăn khế trả vàng'!",
    hint: "Cắt ngang quả sẽ thấy hình ngôi sao 5 cánh!"
  },
  {
    id: "dg_27",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Một cây mà có năm cành,\nChẳng ra hoa lá, giúp mình cầm nâng?\n(Là bộ phận nào?)",
    options: ["Bàn tay", "Cành tre", "Bàn chân", "Cây xương rồng"],
    answer: 0,
    acceptedAnswers: ["ban tay", "tay", "nam ngon tay"],
    explanation: "Bàn tay con người có 5 ngón tay linh hoạt giúp cầm nắm, viết lách và lao động sáng tạo!",
    hint: "Bộ phận có 5 ngón giúp bạn cầm bút viết bài!"
  },
  {
    id: "dg_28",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Mình vuông vức, áo xanh màu lá,\nTrong trắng ngần, nhân đậu thịt thơm?\n(Là bánh truyền thống nào?)",
    options: ["Bánh chưng", "Bánh giầy", "Bánh tét", "Bánh giò"],
    answer: 0,
    acceptedAnswers: ["banh chung"],
    explanation: "Bánh chưng vuông gói lá dong xanh, bên trong gạo nếp trắng dẻo bọc nhân đậu xanh thịt mỡ — biểu tượng Tết cổ truyền Việt Nam!",
    hint: "Món bánh hình vuông không thể thiếu ngày Tết Nguyên Đán!"
  },
  {
    id: "dg_29",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Con gì nhỏ bé chăm làm,\nBay tìm nhụy ngọt xây nên mật vàng?",
    options: ["Con ong mật", "Con bướm", "Con chuồn chuồn", "Con bọ rùa"],
    answer: 0,
    acceptedAnswers: ["con ong", "ong", "ong mat"],
    explanation: "Con ong mật cần mẫn đi hút mật hoa khắp vườn để chắt chiu nên những giọt mật ong vàng óng thơm ngon!",
    hint: "Biểu tượng của sự chăm chỉ và tạo ra mật ngọt!"
  },
  {
    id: "dg_30",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Vừa dài vừa mảnh lại cong,\nĐôi bạn thân thiết gắp chung bữa cơm?\n(Là vật gì?)",
    options: ["Đôi đũa", "Cái thìa", "Cái dĩa", "Cái muôi"],
    answer: 0,
    acceptedAnswers: ["doi dua", "dua", "chiec dua"],
    explanation: "Đôi đũa luôn đi thành cặp, là vật dụng văn hóa ẩm thực quen thuộc trong mọi bữa cơm gia đình Việt!",
    hint: "Luôn đi thành cặp trong mâm cơm người Việt!"
  },
  {
    id: "dg_31",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Thân gầy mà mặc áo hoa,\nĐêm về tỏa sáng cả nhà quây quần?\n(Là vật gì xưa và nay?)",
    options: ["Cây nến (hoặc bóng đèn)", "Cây chổi", "Cây sáo trúc", "Cây thước kẻ"],
    answer: 0,
    acceptedAnswers: ["cay nen", "nen", "den", "ngon nen"],
    explanation: "Cây nến có thân mảnh, khi thắp lên ánh lửa ấm áp tỏa sáng giữa đêm tối!",
    hint: "Thường được thắp lên trên bánh sinh nhật hoặc khi mất điện!"
  },
  {
    id: "dg_32",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Quanh năm đứng gác trước nhà,\nKhách quen vẫy đuôi, kẻ lạ sủa vang?",
    options: ["Con chó", "Con mèo", "Con ngỗng", "Con vịt"],
    answer: 0,
    acceptedAnswers: ["con cho", "cho", "chu cho"],
    explanation: "Chú chó trung thành luôn trông giữ nhà cửa, mừng rỡ vẫy đuôi khi gặp chủ và sủa báo hiệu khi có người lạ!",
    hint: "Người bạn bốn chân trung thành nhất của con người!"
  },
  {
    id: "dg_33",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Mắt sáng lung linh trong đêm,\nBước đi nhẹ bẫng, chuyên rình bắt chuột?",
    options: ["Con mèo", "Con cú", "Con sóc", "Con cáo"],
    answer: 0,
    acceptedAnswers: ["con meo", "meo"],
    explanation: "Con mèo có đệm chân êm giúp đi không phát tiếng động, mắt nhìn rõ trong bóng tối và rất giỏi bắt chuột!",
    hint: "Thú cưng đáng yêu kêu 'meo meo'!"
  },
  {
    id: "dg_34",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Cây gì thân thẳng từng đốt,\nRuột rỗng mà bền, làm cầu làm nhà?\n(Biểu tượng làng quê Việt Nam)",
    options: ["Cây tre", "Cây cau", "Cây dừa", "Cây chuối"],
    answer: 0,
    acceptedAnswers: ["cay tre", "tre", "tre viet nam"],
    explanation: "Cây tre Việt Nam có thân chia đốt, ruột rỗng nhưng dẻo dai bền bỉ — biểu tượng cho khí chất ngay thẳng, kiên cường của dân tộc!",
    hint: "Loài cây gắn với truyền thuyết Thánh Gióng!"
  },
  {
    id: "dg_35",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Mặt tròn vành vạnh như gương,\nĐêm rằm tỏa sáng khắp đường quê hương?",
    options: ["Mặt Trăng (Trăng rằm)", "Mặt Trời", "Ngọn hải đăng", "Chiếc đèn lồng"],
    answer: 0,
    acceptedAnswers: ["mat trang", "trang ram", "trang", "ong trang"],
    explanation: "Trăng rằm (nhất là đêm Rằm Trung Thu) tròn vành vạnh sáng dịu khắp xóm làng!",
    hint: "Tỏa sáng vằng vặc trên bầu trời đêm Trung Thu!"
  },

  // ====================================================
  // 2. 🧠 ĐỐ MẸO & CHƠI CHỮ VUI NHỘN (35 CÂU - 100% TRONG SÁNG)
  // ====================================================
  {
    id: "dm_01",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Cái gì người mua biết, người bán biết, nhưng người trực tiếp sử dụng lại không bao giờ biết?",
    options: ["Cỗ quan tài", "Hộp quà bí mật", "Đồng hồ báo thức", "Đôi giày mới"],
    answer: 0,
    acceptedAnswers: ["quan tai", "co quan tai", "ao quan"],
    explanation: "Cỗ quan tài! Người bán và người mua đều biết rõ, chỉ có người nằm bên trong là đã qua đời nên không thể biết!",
    hint: "Vật dụng đặc biệt dành cho người đã khuất!"
  },
  {
    id: "dm_02",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Con gì đập thì sống, không đập thì chết?",
    options: ["Con tim (trái tim)", "Con muỗi", "Con rắn", "Con kiến"],
    answer: 0,
    acceptedAnswers: ["con tim", "trai tim", "tim"],
    explanation: "Trái tim (con tim)! Tim còn đập nhịp nhàng thì còn sống, tim ngừng đập thì không còn sự sống!",
    hint: "Cơ quan co bóp liên tục suốt đời trong lồng ngực!"
  },
  {
    id: "dm_03",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Trong căn phòng tối có 1 ngọn nến, 1 đèn dầu và 1 lò sưởi củi. Bạn chỉ có đúng 1 que diêm. Hỏi bạn phải thắp cái gì đầu tiên?",
    options: ["Quẹt que diêm trước", "Thắp ngọn nến trước", "Thắp đèn dầu trước", "Nhóm lò sưởi trước"],
    answer: 0,
    acceptedAnswers: ["que diem", "quet diem", "bat que diem", "diem"],
    explanation: "Phải quẹt que diêm đầu tiên để tạo ra lửa, rồi mới châm được nến hay đèn dầu!",
    hint: "Trước khi đốt bất cứ thứ gì, cần làm gì với vật đang cầm trên tay?"
  },
  {
    id: "dm_04",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Cái gì màu đen khi bạn mua về, màu đỏ khi bạn sử dụng và màu xám khi bạn vứt đi?",
    options: ["Than củi (than hoa)", "Thanh sắt", "Pin điện thoại", "Bút chì gỗ"],
    answer: 0,
    acceptedAnswers: ["than", "than cui", "than hoa", "hon than"],
    explanation: "Than củi mua về màu đen, khi cháy rực đỏ hồng, cháy tàn hết thì thành tro màu xám!",
    hint: "Nhiên liệu đốt quen thuộc dùng nướng đồ ăn hoặc sưởi ấm!"
  },
  {
    id: "dm_05",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Con cua đỏ dài 10cm chạy thi với con cua xanh dài 15cm. Hỏi con nào về đích trước?",
    options: ["Con cua xanh", "Con cua đỏ", "Hai con về cùng lúc", "Không con nào chạy được"],
    answer: 0,
    acceptedAnswers: ["cua xanh", "con cua xanh"],
    explanation: "Con cua đỏ là con đã bị luộc chín rồi nên không thể chạy được nữa; con cua xanh đang sống chắc chắn về đích trước!",
    hint: "Khi nào thì vỏ của một con cua chuyển thành màu đỏ au?"
  },
  {
    id: "dm_06",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Bộ phận nào trên cơ thể bạn mà tay trái dễ dàng nắm được, nhưng tay phải không bao giờ tự nắm được?",
    options: ["Khuỷu tay phải (hoặc bàn tay phải)", "Đầu gối trái", "Tai phải", "Vai trái"],
    answer: 0,
    acceptedAnswers: ["khuyu tay phai", "tay phai", "ban tay phai", "cui cho tay phai"],
    explanation: "Bàn tay phải không thể tự nắm lấy cổ tay hay khuỷu tay của chính cánh tay phải, còn tay trái nắm rất dễ!",
    hint: "Thử giơ tay phải lên xem nó có tự nắm được khuỷu tay của chính nó không!"
  },
  {
    id: "dm_07",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Một người đi bộ dưới trời mưa to, không đội mũ, không che ô, không mặc áo mưa nhưng đầu không ướt một sợi tóc nào. Vì sao?",
    options: ["Vì người đó bị hói (không có tóc)", "Vì người đó chạy quá nhanh", "Vì mưa rơi rất thưa", "Vì tóc người đó không thấm nước"],
    answer: 0,
    acceptedAnswers: ["hoi", "hoi dau", "khong co toc", "dau troc", "troc dau"],
    explanation: "Vì người đó không có sợi tóc nào trên đầu nên đương nhiên không bị ướt sợi tóc nào!",
    hint: "Đọc kỹ cụm từ 'không ướt một sợi tóc nào'!"
  },
  {
    id: "dm_08",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Trong một năm dương lịch bình thường (không nhuận), có bao nhiêu tháng có ngày 28?",
    options: ["Cả 12 tháng", "Chỉ có 1 tháng (tháng 2)", "6 tháng", "11 tháng"],
    answer: 0,
    acceptedAnswers: ["12", "12 thang", "ca 12 thang", "tat ca"],
    explanation: "Tháng nào trong năm cũng đều có ngày 28! Tháng 2 chỉ là tháng duy nhất dừng ở ngày 28 (năm thường) thôi!",
    hint: "Đề hỏi 'có ngày 28', không phải 'chỉ có 28 ngày'!"
  },
  {
    id: "dm_09",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Quần gì rộng lớn nhất thế giới?",
    options: ["Quần đảo", "Quần jeans", "Quần thể thao", "Quần áo"],
    answer: 0,
    acceptedAnswers: ["quan dao", "cac quan dao"],
    explanation: "Quần đảo (tập hợp nhiều hòn đảo trải dài trên đại dương mênh mông) là 'quần' rộng lớn nhất!",
    hint: "Từ Hán-Việt trong môn Địa lý chỉ tập hợp nhiều hòn đảo!"
  },
  {
    id: "dm_10",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Cuốn lịch nào dài nhất trong tất cả các loại lịch?",
    options: ["Lịch sử", "Lịch vạn niên", "Lịch âm dương", "Lịch treo tường"],
    answer: 0,
    acceptedAnswers: ["lich su"],
    explanation: "Lịch sử kéo dài hàng ngàn, hàng triệu năm từ thuở sơ khai đến tận hôm nay!",
    hint: "Tên một môn học ghi chép tiến trình phát triển của nhân loại!"
  },
  {
    id: "dm_11",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Thức uống quen thuộc nào ghép từ ký hiệu hóa học của Canxi (Ca) và Sắt (Fe)?",
    options: ["Cà phê (Ca-Fe)", "Sữa tươi", "Trà đào", "Nước cam"],
    answer: 0,
    acceptedAnswers: ["ca phe", "cafe", "coffee"],
    explanation: "Cà phê viết tắt là CaFe: Ca là Canxi, Fe là Sắt trong bảng tuần hoàn hóa học!",
    hint: "Thức uống giúp tỉnh táo mỗi buổi sáng!"
  },
  {
    id: "dm_12",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Từ nào trong tiếng Việt mà hầu như ai nhìn thấy cũng đọc là 'Sai'?",
    options: ["Từ 'Sai'", "Từ 'Lỗi'", "Từ 'Nhầm'", "Từ 'Trượt'"],
    answer: 0,
    acceptedAnswers: ["sai", "tu sai", "chu sai"],
    explanation: "Nhìn thấy chữ 'Sai' thì đương nhiên ai cũng đọc đúng âm là 'Sai' rồi!",
    hint: "Từ trái nghĩa với 'Đúng'!"
  },
  {
    id: "dm_13",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Cái gì càng rửa thì càng bẩn?",
    options: ["Nước (nước rửa)", "Chiếc khăn mặt", "Cái chén sứ", "Đôi bàn tay"],
    answer: 0,
    acceptedAnswers: ["nuoc", "nuoc rua"],
    explanation: "Nước sạch đem đi rửa đồ bẩn thì đồ sẽ sạch đi, còn chính nước rửa lại càng ngày càng đục bẩn!",
    hint: "Thứ bạn dùng để làm sạch bát đĩa hay quần áo!"
  },
  {
    id: "dm_14",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Cái gì càng cắt đi thì lại càng dài ra?",
    options: ["Con đường (hoặc cái hố / rãnh đào)", "Sợi dây thừng", "Tờ giấy trắng", "Cây bút chì"],
    answer: 0,
    acceptedAnswers: ["cai ho", "con duong", "ho", "cai ranh"],
    explanation: "Càng đào/cắt bỏ đất đá đi thì cái hố (hay đường hầm) càng rộng và dài sâu hơn!",
    hint: "Hãy nghĩ đến việc đào đất tạo thành một khoảng trống!"
  },
  {
    id: "dm_15",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Cái gì càng chia sẻ cho nhiều người thì bạn lại càng có nhiều hơn (không hề bị mất đi)?",
    options: ["Kiến thức / niềm vui", "Tiền mặt trong ví", "Chiếc bánh kem", "Viên kẹo ngọt"],
    answer: 0,
    acceptedAnswers: ["kien thuc", "niem vui", "tri thuc", "tinh yeu thuong"],
    explanation: "Kiến thức và niềm vui càng chia sẻ cho người khác thì bản thân mình càng hiểu sâu và hạnh phúc hơn!",
    hint: "Giá trị tinh thần quý báu nhất trong thư viện và trường học!"
  },
  {
    id: "dm_16",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Sở thú bị cháy đột ngột, hỏi con vật nào chạy ra khỏi chuồng đầu tiên?",
    options: ["Con người (khách tham quan và nhân viên)", "Con báo đốm", "Con khỉ", "Con voi"],
    answer: 0,
    acceptedAnswers: ["con nguoi", "nguoi"],
    explanation: "Các con thú đều bị nhốt trong chuồng khóa kín, chỉ có con người (khách tham quan, nhân viên) đi tự do bên ngoài mới chạy ra đầu tiên!",
    hint: "Ai là người không bị nhốt trong chuồng tại sở thú?"
  },
  {
    id: "dm_17",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Bệnh gì mà bác sĩ giỏi đến mấy cũng phải bó tay?",
    options: ["Bệnh gãy tay", "Bệnh cảm cúm", "Bệnh đau đầu", "Bệnh mất ngủ"],
    answer: 0,
    acceptedAnswers: ["gay tay", "benh gay tay"],
    explanation: "Chơi chữ dí dỏm: bị gãy tay thì bác sĩ bắt buộc phải 'bó tay' (bó bột cánh tay) để cố định xương!",
    hint: "Hiểu cụm từ 'bó tay' theo đúng nghĩa đen trong y tế!"
  },
  {
    id: "dm_18",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Núi nào bị chặt ra từng khúc?",
    options: ["Núi Thái Sơn", "Núi Phú Sĩ", "Núi Bà Đen", "Núi Ngũ Hành Sơn"],
    answer: 0,
    acceptedAnswers: ["nui thai son", "thai son"],
    explanation: "Chơi chữ thú vị: 'Thái' nghĩa là thái/cắt ra từng khúc, 'Sơn' nghĩa là núi -> Núi Thái Sơn!",
    hint: "Một ngọn núi nổi tiếng xuất hiện trong câu ca dao 'Công cha như núi...'!"
  },
  {
    id: "dm_19",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Con đường nào dài nhất mà ai cũng từng nghe tên?",
    options: ["Đường đời", "Đường cao tốc Bắc Nam", "Đường xích đạo", "Đường sắt xuyên Á"],
    answer: 0,
    acceptedAnswers: ["duong doi"],
    explanation: "Đường đời đi suốt cả một kiếp người với bao chông gai và trải nghiệm!",
    hint: "Gắn liền với suốt cuộc sống của mỗi con người!"
  },
  {
    id: "dm_20",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Bánh gì không ai muốn ăn nhất?",
    options: ["Bánh xe (hoặc bánh răng)", "Bánh mì", "Bánh bông lan", "Bánh bao"],
    answer: 0,
    acceptedAnswers: ["banh xe", "banh rang"],
    explanation: "Bánh xe làm bằng cao su và kim loại thì làm sao mà ăn được!",
    hint: "Loại 'bánh' lăn tròn trên mặt đường mỗi ngày!"
  },
  {
    id: "dm_21",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Cái gì luôn ở phía trước bạn nhưng bạn không bao giờ nhìn thấy được?",
    options: ["Tương lai", "Chiếc kính cận", "Cây cầu phía trước", "Bầu trời"],
    answer: 0,
    acceptedAnswers: ["tuong lai"],
    explanation: "Tương lai luôn nằm ở phía trước chúng ta nhưng chưa xảy ra nên không ai nhìn thấy trước được!",
    hint: "Một khái niệm về thời gian đối lập với quá khứ!"
  },
  {
    id: "dm_22",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Cái gì cứ tăng lên mãi mà không bao giờ giảm xuống?",
    options: ["Tuổi tác của con người", "Nhiệt độ thời tiết", "Giá xăng dầu", "Mực nước thủy triều"],
    answer: 0,
    acceptedAnswers: ["tuoi", "tuoi tac", "so tuoi"],
    explanation: "Mỗi năm trôi qua tuổi tác của mỗi người chỉ tăng thêm 1 tuổi chứ không bao giờ lùi lại!",
    hint: "Cứ đến ngày sinh nhật là con số này tăng thêm 1!"
  },
  {
    id: "dm_23",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Bạn ném một quả bóng đi thật mạnh, nó không va vào tường hay chạm vào ai, nhưng một lúc sau lại tự bay thẳng về phía bạn. Bạn đã ném theo hướng nào?",
    options: ["Ném thẳng đứng lên trời", "Ném về phía đông", "Ném sát mặt đất", "Ném ngang mặt hồ"],
    answer: 0,
    acceptedAnswers: ["nem len troi", "len tren", "thang dung len troi"],
    explanation: "Khi bạn ném thẳng đứng lên trời, trọng lực sẽ kéo quả bóng rơi thẳng ngược trở lại đúng chỗ bạn đứng!",
    hint: "Nhờ lực hút của Trái Đất (trọng lực)!"
  },
  {
    id: "dm_24",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Cái gì thuộc về riêng bạn nhưng người khác lại dùng nó còn nhiều hơn cả chính bạn?",
    options: ["Tên của bạn", "Chiếc điện thoại", "Cây bút viết", "Quyển sổ tay"],
    answer: 0,
    acceptedAnswers: ["ten", "ten cua ban", "cai ten"],
    explanation: "Tên của bạn thuộc về riêng bạn, nhưng hàng ngày bạn bè, thầy cô và người thân mới là người gọi tên bạn nhiều nhất!",
    hint: "Mỗi khi có ai muốn gọi bạn, họ sẽ nhắc đến thứ này!"
  },
  {
    id: "dm_25",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Cái gì đi khắp thế gian mà vẫn luôn nằm yên ở một góc?",
    options: ["Con tem thư", "Chiếc va li", "Chiếc máy bay", "Con tàu thủy"],
    answer: 0,
    acceptedAnswers: ["con tem", "tem thu", "tem"],
    explanation: "Con tem dán cố định ở đúng một góc của phong bì thư nhưng theo lá thư bay đi khắp thế giới!",
    hint: "Thứ nhỏ nhắn dán ở góc trên bên phải mỗi phong bì thư!"
  },
  {
    id: "dm_26",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Một con tàu điện chạy về hướng Bắc với tốc độ 60 km/h, gió thổi ngược từ hướng Bắc xuống Nam. Hỏi khói tàu bay về hướng nào?",
    options: ["Tàu điện không có khói", "Bay về hướng Nam", "Bay về hướng Bắc", "Bay lên thẳng trời"],
    answer: 0,
    acceptedAnswers: ["khong co khoi", "tau dien khong co khoi", "khong bay"],
    explanation: "Tàu chạy bằng điện thì làm gì thải ra khói đâu mà bay về hướng nào!",
    hint: "Đọc kỹ loại tàu được nhắc ngay ở câu đầu!"
  },
  {
    id: "dm_27",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Con gì mang tiếng 'ăn gian' nhất trên bàn cờ vua?",
    options: ["Con Mã (nhảy qua đầu quân khác)", "Con Tốt", "Con Hậu", "Con Vua"],
    answer: 0,
    acceptedAnswers: ["con ma", "quan ma", "ma"],
    explanation: "Trong cờ vua, quân Mã (hình con ngựa) là quân duy nhất được phép nhảy vượt qua đầu các quân cờ khác theo hình chữ L!",
    hint: "Quân cờ hình con ngựa đi theo hình chữ L!"
  },
  {
    id: "dm_28",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Trên đời này có thứ gì nặng 1kg sắt và 1kg bông gòn, cái nào nặng hơn?",
    options: ["Nặng bằng nhau (đều là 1kg)", "1kg sắt nặng hơn", "1kg bông gòn nặng hơn", "Tùy thời tiết"],
    answer: 0,
    acceptedAnswers: ["bang nhau", "nang bang nhau", "nhu nhau"],
    explanation: "Đều có khối lượng đúng 1kg nên hai thứ nặng hoàn toàn bằng nhau, chỉ khác nhau về thể tích thôi!",
    hint: "Nhìn thật kỹ con số khối lượng của cả hai vật!"
  },
  {
    id: "dm_29",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Con gì có cánh mà không biết bay, mặc 'áo vest đen trắng' bơi lội cực giỏi ở Nam Cực?",
    options: ["Chim cánh cụt", "Chim đà điểu", "Con vịt trời", "Chim hải âu"],
    answer: 0,
    acceptedAnswers: ["chim canh cut", "canh cut"],
    explanation: "Chim cánh cụt không bay được trên không nhưng đôi cánh tiến hóa như mái chèo giúp nó 'bay' cực nhanh dưới nước!",
    hint: "Loài chim dễ thương nổi tiếng sống ở vùng băng giá Nam Cực!"
  },
  {
    id: "dm_30",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Ngôi nhà màu xanh làm từ gạch xanh, ngôi nhà màu đỏ làm từ gạch đỏ. Vậy 'nhà kính' (trồng cây) làm từ gì?",
    options: ["Làm từ kính (thủy tinh / nhựa trong suốt)", "Làm từ gạch kính", "Làm từ gạch xanh lá", "Làm từ gỗ"],
    answer: 0,
    acceptedAnswers: ["kinh", "thuy tinh", "lam tu kinh"],
    explanation: "Nhà kính nông nghiệp được dựng bằng kính hoặc vật liệu trong suốt để giữ nhiệt và đón ánh nắng cho cây trồng!",
    hint: "Đừng để hai câu đầu đánh lừa, đọc đúng tên gọi 'nhà kính'!"
  },
  {
    id: "dm_31",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Môn thể thao nào mà người chơi cứ đi giật lùi mới giành được chiến thắng?",
    options: ["Kéo co", "Chạy tiếp sức", "Bóng rổ", "Cầu lông"],
    answer: 0,
    acceptedAnswers: ["keo co"],
    explanation: "Trong môn kéo co, đội nào kéo dây lùi về phía mình mạnh hơn sẽ kéo đối phương qua vạch và chiến thắng!",
    hint: "Trò chơi tập thể dùng một sợi dây thừng lớn!"
  },
  {
    id: "dm_32",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Cái gì không có cánh vẫn bay, không có mắt vẫn khóc?",
    options: ["Đám mây (mây bay và mưa rơi)", "Cơn bão", "Cánh diều", "Chiếc máy bay"],
    answer: 0,
    acceptedAnswers: ["dam may", "may"],
    explanation: "Đám mây trôi bay trên trời và khi ngưng tụ nặng hạt thì đổ mưa như đang 'khóc'!",
    hint: "Hình ảnh ẩn dụ văn học về thời tiết mưa nắng!"
  },
  {
    id: "dm_33",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Cái gì có cổ mà không có miệng, cũng chẳng có đầu?",
    options: ["Cái chai (hoặc chiếc áo)", "Con hươu cao cổ", "Con thiên nga", "Bức tượng bán thân"],
    answer: 0,
    acceptedAnswers: ["cai chai", "cai ao", "co chai", "co ao"],
    explanation: "Cái chai có 'cổ chai', chiếc áo có 'cổ áo' — cả hai đều có cổ nhưng đương nhiên không có đầu hay miệng!",
    hint: "Nghĩ đến những đồ vật quen thuộc có từ 'cổ' trong cấu tạo!"
  },
  {
    id: "dm_34",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Chữ tiếng Việt nào ghép từ 'chín' và 'H' tạo thành một từ có nghĩa quen thuộc?",
    options: ["Chữ 'CHÍNH'", "Chữ 'HỌC HÀNH'", "Chữ 'HẠNH PHÚC'", "Chữ 'HOÀN HẢO'"],
    answer: 0,
    acceptedAnswers: ["chinh", "chu chinh"],
    explanation: "Câu đố chữ hóm hỉnh: 'chín' + 'H' đọc liền là 'CHÍNH' (như chính xác, chính trực)!",
    hint: "Đọc liền hai âm 'chín' + 'H' thành một chữ có nghĩa!"
  },
  {
    id: "dm_35",
    category: "🧠 Đố Mẹo & Vui Nhộn",
    catKey: "do_meo",
    question: "Vào ban ngày có thể nhìn thấy rất rõ, nhưng cứ hễ bạn nhắm mắt lại thì vẫn thấy gì?",
    options: ["Thấy tối đen", "Thấy bầu trời", "Thấy ánh nắng", "Thấy chiếc đồng hồ"],
    answer: 0,
    acceptedAnswers: ["toi den", "mau den", "bong toi"],
    explanation: "Khi nhắm mắt lại ánh sáng bị mí mắt chắn lại nên chỉ thấy một màu tối đen thôi!",
    hint: "Hãy thử nhắm mắt lại 1 giây xem bạn thấy gì!"
  },

  // ====================================================
  // 3. 🔢 TOÁN HỌC & TƯ DUY LOGIC (25 CÂU)
  // ====================================================
  {
    id: "th_01",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Trên đĩa có 3 quả táo. Bạn lấy đi 2 quả táo. Hỏi BẠN hiện đang có bao nhiêu quả táo?",
    options: ["2 quả táo", "1 quả táo", "3 quả táo", "0 quả táo"],
    answer: 0,
    acceptedAnswers: ["2", "2 qua", "2 qua tao", "hai"],
    explanation: "Bạn vừa lấy đi 2 quả táo thì trên tay BẠN có 2 quả táo (trên đĩa mới còn lại 1 quả)!",
    hint: "Đọc kỹ chủ ngữ của câu hỏi: hỏi BẠN có mấy quả!"
  },
  {
    id: "th_02",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Một đàn vịt bơi thẳng hàng: có 1 con bơi trước 2 con, 1 con bơi giữa 2 con và 1 con bơi sau 2 con. Hỏi đàn vịt có ít nhất mấy con?",
    options: ["3 con vịt", "4 con vịt", "5 con vịt", "6 con vịt"],
    answer: 0,
    acceptedAnswers: ["3", "3 con", "3 con vit", "ba"],
    explanation: "Chỉ cần 3 con bơi nối đuôi nhau thành một hàng dọc là thỏa mãn cả 3 điều kiện!",
    hint: "Xếp đàn vịt thành một hàng dọc!"
  },
  {
    id: "th_03",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Hai người cha và hai người con cùng đi câu cá. Mỗi người câu được 1 con cá nhưng tổng cộng cả nhóm chỉ có 3 con cá. Tại sao?",
    options: ["Vì cả nhóm chỉ có 3 người: Ông nội, Bố và Con trai", "Vì 1 con cá nhảy xuống nước", "Vì 1 người không mang cần", "Vì 2 người câu chung 1 con"],
    answer: 0,
    acceptedAnswers: ["ong bo con", "3 nguoi", "ong noi bo con"],
    explanation: "3 thế hệ gồm Ông nội, Bố và Con trai: người Bố vừa là con của Ông nội, vừa là cha của Con trai!",
    hint: "Gia đình 3 thế hệ liên tiếp!"
  },
  {
    id: "th_04",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Cần ít nhất bao nhiêu nhát cưa thẳng để cắt một thanh gỗ dài thành 5 khúc bằng nhau (mỗi nhát chỉ cưa 1 vị trí)?",
    options: ["4 nhát cưa", "5 nhát cưa", "3 nhát cưa", "6 nhát cưa"],
    answer: 0,
    acceptedAnswers: ["4", "4 nhat", "4 nhat cua", "bon"],
    explanation: "Để chia thanh gỗ thành N khúc cần N - 1 nhát cưa -> 5 - 1 = 4 nhát cưa!",
    hint: "Số nhát cưa luôn ít hơn số đoạn là 1!"
  },
  {
    id: "th_05",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Một đám bèo trên hồ mỗi ngày tăng diện tích gấp đôi. Sau 20 ngày bèo phủ kín mặt hồ. Hỏi đến ngày thứ mấy bèo phủ đúng nửa mặt hồ?",
    options: ["Ngày thứ 19", "Ngày thứ 10", "Ngày thứ 18", "Ngày thứ 15"],
    answer: 0,
    acceptedAnswers: ["19", "ngay 19", "ngay thu 19"],
    explanation: "Mỗi ngày tăng gấp đôi nên ngày 19 bèo phủ 1/2 hồ, sang ngày 20 nhân đôi lên là kín hồ!",
    hint: "Tính ngược lùi đúng 1 ngày từ ngày thứ 20!"
  },
  {
    id: "th_06",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Một con ốc sên bò lên bức tường cao 10m. Ban ngày bò lên 3m, ban đêm ngủ tụt xuống 2m. Hỏi đến ngày thứ mấy ốc sên chạm tới đỉnh tường?",
    options: ["Ngày thứ 8", "Ngày thứ 10", "Ngày thứ 9", "Ngày thứ 7"],
    answer: 0,
    acceptedAnswers: ["8", "ngay 8", "ngay thu 8", "tam"],
    explanation: "Hết 7 ngày đêm ốc sên lên được 7m. Ban ngày thứ 8 bò thêm 3m đạt 7 + 3 = 10m là chạm đỉnh luôn, không bị tụt nữa!",
    hint: "Tính độ cao sau 7 ngày đêm rồi cộng thêm 3m của ngày thứ 8!"
  },
  {
    id: "th_07",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Có 10 con chim đậu trên cành cây. Một tiếng súng nổ làm rơi 1 con. Hỏi trên cành cây còn lại mấy con chim?",
    options: ["0 con chim", "9 con chim", "1 con chim", "8 con chim"],
    answer: 0,
    acceptedAnswers: ["0", "0 con", "khong con nao", "khong con"],
    explanation: "Nghe tiếng súng nổ lớn, 9 con chim còn lại giật mình bay đi hết nên trên cành còn 0 con!",
    hint: "Phản xạ của đàn chim khi nghe tiếng súng nổ!"
  },
  {
    id: "th_08",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Bố của Lan có 4 người con gái. Ba người con đầu tên là Xuân, Hạ, Thu. Hỏi người con gái thứ tư tên là gì?",
    options: ["Lan", "Đông", "Mai", "Cúc"],
    answer: 0,
    acceptedAnswers: ["lan", "ten lan"],
    explanation: "Ngay đầu câu đã nói 'Bố của Lan có 4 người con gái', vậy người thứ tư chính là Lan!",
    hint: "Đọc kỹ 3 chữ đầu tiên của câu hỏi!"
  },
  {
    id: "th_09",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Nếu 1 con gà mái đẻ đều đặn 1 quả trứng mỗi ngày, thì 10 con gà mái như thế đẻ được bao nhiêu quả trứng trong 10 ngày?",
    options: ["100 quả trứng", "10 quả trứng", "20 quả trứng", "50 quả trứng"],
    answer: 0,
    acceptedAnswers: ["100", "100 qua", "100 qua trung", "mot tram"],
    explanation: "10 con gà trong 1 ngày đẻ 10 quả trứng -> trong 10 ngày đẻ 10 x 10 = 100 quả trứng!",
    hint: "Tính số trứng cả đàn đẻ trong 1 ngày trước!"
  },
  {
    id: "th_10",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Bạn đang tham gia một cuộc chạy đua và vừa vượt qua người đang đứng vị trí thứ nhì. Hỏi lúc này bạn đang đứng thứ mấy?",
    options: ["Thứ nhì", "Thứ nhất", "Thứ ba", "Thứ tư"],
    answer: 0,
    acceptedAnswers: ["thu nhi", "thu 2", "nhi", "2"],
    explanation: "Vượt qua người đứng thứ nhì thì bạn thế vào đúng vị trí thứ nhì của họ (người thứ nhất vẫn ở phía trước)!",
    hint: "Bạn chỉ mới vượt qua người thứ 2 thôi nhé!"
  },
  {
    id: "th_11",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Giá một cây vợt cầu lông và một quả cầu tổng cộng là 110.000đ. Cây vợt đắt hơn quả cầu 100.000đ. Hỏi quả cầu giá bao nhiêu?",
    options: ["5.000đ", "10.000đ", "15.000đ", "20.000đ"],
    answer: 0,
    acceptedAnswers: ["5000", "5 000", "5k", "5000d"],
    explanation: "Quả cầu 5.000đ, cây vợt đắt hơn 100.000đ tức là 105.000đ. Tổng: 105.000 + 5.000 = 110.000đ! (Nếu cầu 10k thì vợt 110k, tổng thành 120k mất rồi!)",
    hint: "Đặt giá quả cầu là x, khi đó giá vợt là x + 100.000!"
  },
  {
    id: "th_12",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "5 chiếc máy giống nhau mất đúng 5 phút để sản xuất ra 5 sản phẩm. Hỏi 100 chiếc máy như vậy mất bao nhiêu phút để làm ra 100 sản phẩm?",
    options: ["5 phút", "100 phút", "20 phút", "1 phút"],
    answer: 0,
    acceptedAnswers: ["5", "5 phut", "nam phut"],
    explanation: "Mỗi máy mất 5 phút để làm ra 1 sản phẩm. Vậy 100 máy chạy song song cùng lúc vẫn chỉ mất đúng 5 phút để ra 100 sản phẩm!",
    hint: "Tính xem 1 máy cần bao nhiêu phút để tạo ra 1 sản phẩm!"
  },
  {
    id: "th_13",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Trong một hộp kín có 10 chiếc tất đen và 10 chiếc tất trắng lẫn lộn (không phân biệt trái phải). Bạn cần nhắm mắt lấy ít nhất bao nhiêu chiếc để CHẮC CHẮN có 1 đôi cùng màu?",
    options: ["3 chiếc", "2 chiếc", "11 chiếc", "4 chiếc"],
    answer: 0,
    acceptedAnswers: ["3", "3 chiec", "ba chiec"],
    explanation: "Theo nguyên lý Dirichlet: chỉ có 2 màu (đen và trắng), nên lấy 3 chiếc chắc chắn có ít nhất 2 chiếc cùng màu tạo thành 1 đôi!",
    hint: "Chỉ có 2 màu tất, nếu 2 chiếc đầu khác màu thì chiếc thứ 3 sẽ ra sao?"
  },
  {
    id: "th_14",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Tìm số tiếp theo trong dãy số Fibonacci quen thuộc: 1, 1, 2, 3, 5, 8, 13, ...?",
    options: ["21", "18", "20", "24"],
    answer: 0,
    acceptedAnswers: ["21", "hai muoi mot"],
    explanation: "Quy luật Fibonacci: mỗi số bằng tổng hai số liền trước nó -> 8 + 13 = 21!",
    hint: "Cộng hai số cuối cùng trong dãy lại với nhau!"
  },
  {
    id: "th_15",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Một chiếc đồng hồ treo tường đánh 6 tiếng chuông lúc 6 giờ mất tổng cộng 5 giây (tính từ tiếng đầu đến tiếng cuối). Hỏi lúc 12 giờ, đồng hồ đánh 12 tiếng chuông mất bao nhiêu giây?",
    options: ["11 giây", "10 giây", "12 giây", "9 giây"],
    answer: 0,
    acceptedAnswers: ["11", "11 giay", "muoi mot giay"],
    explanation: "6 tiếng chuông có 5 khoảng nghỉ, mất 5 giây -> mỗi khoảng nghỉ là 1 giây. 12 tiếng chuông có 11 khoảng nghỉ -> mất đúng 11 giây!",
    hint: "Đếm số KHOẢNG THỜI GIAN giữa các tiếng chuông!"
  },
  {
    id: "th_16",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Khi đồng hồ kim chỉ đúng 3 giờ 15 phút, góc nhọn tạo bởi kim giờ và kim phút bằng bao nhiêu độ?",
    options: ["7,5 độ", "0 độ", "15 độ", "30 độ"],
    answer: 0,
    acceptedAnswers: ["7 5", "7.5", "7,5 do", "7.5 do"],
    explanation: "Lúc 3h15, kim phút ở đúng số 3 (90°), còn kim giờ đã dịch chuyển thêm 1/4 quãng đường từ số 3 sang số 4 (1/4 của 30° = 7,5°), nên hai kim lệch nhau đúng 7,5°!",
    hint: "Kim giờ không đứng im ở số 3 đâu, nó đã nhích thêm 1/4 giờ!"
  },
  {
    id: "th_17",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Bác sĩ kê cho bạn 3 viên thuốc và dặn cứ cách đúng 30 phút uống 1 viên. Hỏi từ lúc uống viên đầu tiên đến lúc uống xong viên cuối cùng mất bao lâu?",
    options: ["60 phút (1 tiếng)", "90 phút (1 tiếng rưỡi)", "30 phút", "120 phút"],
    answer: 0,
    acceptedAnswers: ["60", "60 phut", "1 tieng", "1 gio"],
    explanation: "Phút 0 uống viên 1 -> phút 30 uống viên 2 -> phút 60 uống viên 3. Tổng cộng chỉ mất đúng 60 phút!",
    hint: "Viên đầu tiên uống ngay tại thời điểm 0 phút!"
  },
  {
    id: "th_18",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Nếu có 6 cái bánh nướng đều trên 1 chảo, mỗi lần chảo chỉ đặt được tối đa 4 cái, mỗi mặt nướng mất 2 phút. Hỏi cần ít nhất bao nhiêu phút để nướng chín cả 2 mặt của cả 6 cái bánh?",
    options: ["6 phút", "8 phút", "12 phút", "4 phút"],
    answer: 0,
    acceptedAnswers: ["6", "6 phut", "sau phut"],
    explanation: "Tổng có 6 x 2 = 12 mặt bánh. Chảo nướng được 4 mặt/lần -> cần 12 / 4 = 3 lượt x 2 phút = 6 phút! (Lượt 1: A1,B1,C1,D1; Lượt 2: A2,B2,E1,F1; Lượt 3: C2,D2,E2,F2).",
    hint: "Tính tổng số MẶT bánh cần nướng rồi chia cho 4 mặt mỗi lượt!"
  },
  {
    id: "th_19",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Một phòng có 4 góc tường. Mỗi góc có 1 con mèo đang ngồi. Trước mặt mỗi con mèo đều có 3 con mèo khác. Hỏi trong phòng có tất cả mấy con mèo?",
    options: ["4 con mèo", "16 con mèo", "12 con mèo", "8 con mèo"],
    answer: 0,
    acceptedAnswers: ["4", "4 con", "4 con meo", "bon"],
    explanation: "Chỉ có đúng 4 con mèo ngồi ở 4 góc phòng nhìn vào nhau — mỗi con đều thấy 3 con kia ở 3 góc còn lại!",
    hint: "4 con mèo ngồi ở 4 góc nhìn vào trung tâm căn phòng!"
  },
  {
    id: "th_20",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Tìm giá trị của biểu thức toán học sau: 6 + 6 ÷ 2 × 3 = ?",
    options: ["15", "18", "7", "9"],
    answer: 0,
    acceptedAnswers: ["15", "muoi lam"],
    explanation: "Theo thứ tự ưu tiên phép tính: nhân chia trước (từ trái sang phải), cộng trừ sau -> 6 ÷ 2 = 3; 3 × 3 = 9; 6 + 9 = 15!",
    hint: "Thực hiện phép chia và nhân từ trái sang phải trước khi cộng!"
  },
  {
    id: "th_21",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Năm nay anh 12 tuổi, em 6 tuổi (anh gấp đôi tuổi em). Hỏi khi anh 30 tuổi thì em bao nhiêu tuổi?",
    options: ["24 tuổi", "15 tuổi", "20 tuổi", "26 tuổi"],
    answer: 0,
    acceptedAnswers: ["24", "24 tuoi"],
    explanation: "Hiệu số tuổi giữa hai anh em luôn không đổi là 12 - 6 = 6 tuổi. Khi anh 30 tuổi thì em 30 - 6 = 24 tuổi!",
    hint: "Khoảng cách tuổi giữa hai anh em không bao giờ thay đổi!"
  },
  {
    id: "th_22",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Lấy 30 chia cho 1/2 (một nửa), rồi cộng thêm 10. Kết quả bằng bao nhiêu?",
    options: ["70", "25", "40", "20"],
    answer: 0,
    acceptedAnswers: ["70", "bay muoi"],
    explanation: "Chia cho 1/2 tức là nhân với 2! 30 ÷ (1/2) = 60, cộng thêm 10 được 70!",
    hint: "Chia cho phân số 1/2 bằng nhân với 2 nhé!"
  },
  {
    id: "th_23",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Trong một nhóm 5 người bạn gặp nhau, mỗi người đều bắt tay đúng 1 lần với tất cả những người còn lại. Hỏi có tổng cộng bao nhiêu cái bắt tay?",
    options: ["10 cái bắt tay", "20 cái bắt tay", "25 cái bắt tay", "15 cái bắt tay"],
    answer: 0,
    acceptedAnswers: ["10", "10 cai", "muoi"],
    explanation: "Số cặp bắt tay của n người là n(n-1)/2 = 5 × 4 / 2 = 10 cái bắt tay!",
    hint: "Dùng công thức tổ hợp chọn 2 từ 5 người: 5 × 4 ÷ 2!"
  },
  {
    id: "th_24",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Trong dãy số: 2, 6, 12, 20, 30, ... Số tiếp theo là số nào?",
    options: ["42", "40", "38", "44"],
    answer: 0,
    acceptedAnswers: ["42", "bon muoi hai"],
    explanation: "Hiệu giữa hai số liên tiếp tăng dần +4, +6, +8, +10, tiếp theo là +12 -> 30 + 12 = 42 (hoặc 6 × 7 = 42)!",
    hint: "Xem khoảng cách giữa các số liên tiếp: 4, 6, 8, 10, ...!"
  },
  {
    id: "th_25",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Một cuốn sách dày 100 trang (đánh số từ 1 đến 100). Chữ số '9' xuất hiện bao nhiêu lần trong toàn bộ các số trang?",
    options: ["20 lần", "19 lần", "10 lần", "11 lần"],
    answer: 0,
    acceptedAnswers: ["20", "20 lan", "hai muoi"],
    explanation: "Hàng đơn vị có 10 lần (9, 19, 29... 99) và hàng chục có 10 lần (90, 91... 99). Tổng cộng 10 + 10 = 20 lần (riêng số 99 có hai chữ số 9)!",
    hint: "Đếm riêng chữ số 9 ở hàng đơn vị và hàng chục, nhớ số 99 có 2 chữ số 9!"
  },

  // ====================================================
  // 4. 🎓 TRI THỨC ĐẠI HỌC DUY TÂN (15 CÂU - 100% ĐÃ KIỂM CHỨNG)
  // ====================================================
  {
    id: "dtu_01",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Đại học Duy Tân (DTU) được thành lập vào ngày tháng năm nào theo Quyết định số 666/TTg của Thủ tướng Chính phủ?",
    options: ["11/11/1994", "19/05/1995", "02/09/1996", "20/11/1998"],
    answer: 0,
    acceptedAnswers: ["11/11/1994", "11 11 1994", "1994"],
    explanation: "Đại học Duy Tân thành lập ngày 11/11/1994 theo QĐ 666/TTg của Thủ tướng Chính phủ, là đại học tư thục đầu tiên tại miền Trung!",
    hint: "Ngày 11 tháng 11 năm 1994!"
  },
  {
    id: "dtu_02",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Ngày 07/10/2024, Thủ tướng Chính phủ ban hành Quyết định số 1115/QĐ-TTg đánh dấu bước ngoặt lịch sử nào của Đại học Duy Tân?",
    options: [
      "Chuyển Trường Đại học Duy Tân thành Đại học Duy Tân (đại học ngoài công lập đầu tiên tại Việt Nam)",
      "Sáp nhập Đại học Duy Tân vào Đại học Đà Nẵng",
      "Đổi tên thành Đại học Công nghệ Miền Trung",
      "Mở phân hiệu đầu tiên tại nước ngoài"
    ],
    answer: 0,
    acceptedAnswers: ["chuyen thanh dai hoc", "dai hoc duy tan", "mo hinh dai hoc"],
    explanation: "Theo Quyết định số 1115/QĐ-TTg ngày 07/10/2024, Trường ĐH Duy Tân chính thức chuyển sang mô hình Đại học đa trường thành viên — là Đại học ngoài công lập đầu tiên tại Việt Nam!",
    hint: "Chuyển từ 'Trường Đại học' sang mô hình 'Đại học' đa ngành, đa trường thành viên!"
  },
  {
    id: "dtu_03",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Ai là Nhà giáo Ưu tú, người sáng lập và là Hiệu trưởng đầu tiên của Đại học Duy Tân?",
    options: ["NGƯT. Lê Công Cơ", "GS. Nguyễn Văn Huyên", "GS. Tạ Quang Bửu", "PGS. Trần Văn Khê"],
    answer: 0,
    acceptedAnswers: ["le cong co", "ngut le cong co"],
    explanation: "NGƯT. Lê Công Cơ là người sáng lập, Chủ tịch Hội đồng Quản trị/Hội đồng Đại học kiêm Hiệu trưởng đầu tiên của Đại học Duy Tân!",
    hint: "Vị nhà giáo mang họ Lê đã sáng lập và dẫn dắt Duy Tân từ năm 1994!"
  },
  {
    id: "dtu_04",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Triết lý giáo dục của Đại học Duy Tân bao gồm 5 giá trị cốt lõi nào?",
    options: [
      "Nhân văn - Dân tộc - Dân chủ - Đổi mới - Sáng tạo",
      "Kỷ cương - Tình thương - Trách nhiệm - Đoàn kết - Hội nhập",
      "Đạo đức - Trí tuệ - Thể chất - Thẩm mỹ - Năng động",
      "Chủ động - Trung thực - Kiên trì - Hợp tác - Toàn cầu"
    ],
    answer: 0,
    acceptedAnswers: ["nhan van dan toc dan chu doi moi sang tao", "nhan van"],
    explanation: "Triết lý giáo dục chính thức của Đại học Duy Tân gồm 5 giá trị: Nhân văn - Dân tộc - Dân chủ - Đổi mới - Sáng tạo!",
    hint: "Bắt đầu bằng hai giá trị 'Nhân văn - Dân tộc'!"
  },
  {
    id: "dtu_05",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Khẩu hiệu hành động nổi tiếng thể hiện cam kết với người học của Đại học Duy Tân là gì?",
    options: [
      "Tất cả vì quyền lợi học tập và việc làm của sinh viên",
      "Học tập suốt đời, chinh phục đỉnh cao tri thức",
      "Tiên phong công nghệ, dẫn đầu kỷ nguyên số",
      "Sáng tạo không giới hạn, vươn ra biển lớn"
    ],
    answer: 0,
    acceptedAnswers: ["tat ca vi quyen loi hoc tap va viec lam cua sinh vien", "quyen loi hoc tap"],
    explanation: "Khẩu hiệu cốt lõi của DTU là 'Tất cả vì quyền lợi học tập và việc làm của sinh viên' cùng phương châm 'Bản lĩnh Việt Nam - Đổi mới, Sáng tạo, Vươn tới những tầm cao!'",
    hint: "Nhấn mạnh trực tiếp đến 'quyền lợi học tập và việc làm của sinh viên'!"
  },
  {
    id: "dtu_06",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Trụ sở chính của Đại học Duy Tân tại TP. Đà Nẵng tọa lạc ở địa chỉ nào?",
    options: [
      "Số 254 Nguyễn Văn Linh, Q. Thanh Khê",
      "Số 03 Quang Trung, Q. Hải Châu",
      "Số 209 Phan Thanh, Q. Thanh Khê",
      "Hòa Khánh Nam, Q. Liên Chiểu"
    ],
    answer: 0,
    acceptedAnswers: ["254 nguyen van linh", "254"],
    explanation: "Trụ sở chính của Đại học Duy Tân đặt tại 254 Nguyễn Văn Linh, Q. Thanh Khê, TP. Đà Nẵng!",
    hint: "Nằm trên trục đường lớn nối từ Sân bay Đà Nẵng hướng ra Cầu Rồng!"
  },
  {
    id: "dtu_07",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Trong bảng xếp hạng đại học thế giới QS World University Rankings 2026, Đại học Duy Tân tăng 13 bậc lên vị trí nào toàn cầu?",
    options: [
      "Hạng #=482 thế giới (Top 500 thế giới)",
      "Hạng #=801–1000 thế giới",
      "Hạng #=1201–1400 thế giới",
      "Hạng #=1500+ thế giới"
    ],
    answer: 0,
    acceptedAnswers: ["482", "hang 482", "top 500"],
    explanation: "DTU xếp hạng #=495 ở QS 2025 và tăng 13 bậc lên hạng #=482 thế giới ở QS World University Rankings 2026 (Top 500 thế giới)!",
    hint: "Từ hạng #=495 năm 2025 tăng thêm 13 bậc!"
  },
  {
    id: "dtu_08",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Tính đến nay, Đại học Duy Tân đã có bao nhiêu chương trình đào tạo đạt chuẩn kiểm định kỹ thuật - công nghệ quốc tế ABET (Hoa Kỳ)?",
    options: ["7 chương trình đào tạo", "1 chương trình đào tạo", "2 chương trình đào tạo", "15 chương trình đào tạo"],
    answer: 0,
    acceptedAnswers: ["7", "7 chuong trinh", "bay chuong trinh"],
    explanation: "DTU hiện có 7 chương trình đạt kiểm định ABET (Hoa Kỳ): Kỹ thuật Phần mềm, Điện - Điện tử, Kỹ thuật Mạng, Hệ thống Thông tin Quản lý, Công nghệ Thực phẩm, Công nghệ Kỹ thuật Xây dựng và Điều khiển & Tự động hóa!",
    hint: "Con số nằm giữa 6 và 8!"
  },
  {
    id: "dtu_09",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Đại học Duy Tân hợp tác chuyển giao chương trình CNTT & Kỹ thuật Phần mềm với đại học hàng đầu nào của Hoa Kỳ?",
    options: ["Đại học Carnegie Mellon (CMU)", "Đại học Oxford", "Đại học Tokyo", "Đại học Sydney"],
    answer: 0,
    acceptedAnswers: ["cmu", "carnegie mellon"],
    explanation: "Đại học Duy Tân hợp tác chiến lược với Carnegie Mellon University (CMU) — trường hàng đầu nước Mỹ về Khoa học Máy tính & CNTT!",
    hint: "Viết tắt là CMU!"
  },
  {
    id: "dtu_10",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Các chương trình Du lịch & Khách sạn quốc tế của Đại học Duy Tân đạt chứng nhận kiểm định chất lượng nào của Liên Hợp Quốc?",
    options: ["UNWTO.TedQual", "ISO 9001:2015", "AACSB", "FIBAA"],
    answer: 0,
    acceptedAnswers: ["unwto", "tedqual", "unwto tedqual"],
    explanation: "UNWTO.TedQual là chứng nhận kiểm định chất lượng đào tạo du lịch quốc tế uy tín do Tổ chức Du lịch Thế giới (UNWTO - Liên Hợp Quốc) cấp!",
    hint: "Bắt đầu bằng viết tắt của Tổ chức Du lịch Thế giới Liên Hợp Quốc (UNWTO)!"
  },
  {
    id: "dtu_11",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Đại học Duy Tân hợp tác chuyển giao chương trình Kinh tế, Quản trị Kinh doanh và Du lịch - Khách sạn với đại học công lập danh tiếng nào của Mỹ?",
    options: ["Đại học Bang Pennsylvania (Penn State - PSU)", "Đại học Cambridge", "Đại học Sorbonne", "Đại học Quốc gia Seoul"],
    answer: 0,
    acceptedAnswers: ["psu", "penn state", "pennsylvania state"],
    explanation: "Pennsylvania State University (PSU) là đối tác chiến lược của DTU trong khối ngành Kinh tế, Quản trị và Du lịch - Khách sạn!",
    hint: "Viết tắt là PSU (Penn State)!"
  },
  {
    id: "dtu_12",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Trung tâm Mô phỏng Y khoa MedSIM phục vụ thực hành tiền lâm sàng cho sinh viên Y Dược của Đại học Duy Tân đặt tại cơ sở nào?",
    options: ["Cơ sở Hòa Khánh Nam (Q. Liên Chiểu)", "Cơ sở 03 Quang Trung (Q. Hải Châu)", "Cơ sở 137 Nguyễn Văn Linh", "Cơ sở 209 Phan Thanh"],
    answer: 0,
    acceptedAnswers: ["hoa khanh nam", "hoa khanh", "lien chieu"],
    explanation: "Khuôn viên quy mô lớn tại Hòa Khánh Nam (Q. Liên Chiểu) là nơi đặt các xưởng thực hành kỹ thuật và Trung tâm Mô phỏng Y khoa MedSIM!",
    hint: "Khuôn viên rộng lớn ở quận Liên Chiểu, Đà Nẵng!"
  },
  {
    id: "dtu_13",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Cơ sở 03 Quang Trung (Q. Hải Châu, TP. Đà Nẵng) của Đại học Duy Tân nổi bật với khối đào tạo nào?",
    options: [
      "Khoa học Máy tính, Trí tuệ Nhân tạo (AI) & Công nghệ Thông tin",
      "Nông lâm nghiệp & Chăn nuôi",
      "Hàng hải & Đóng tàu",
      "Khí tượng thủy văn"
    ],
    answer: 0,
    acceptedAnswers: ["khoa hoc may tinh", "cntt", "ai", "sca"],
    explanation: "Cơ sở 03 Quang Trung tại trung tâm Q. Hải Châu là không gian học tập hiện đại nổi bật của khối Khoa học Máy tính, AI và CNTT!",
    hint: "Khối ngành lập trình, phần mềm và công nghệ số!"
  },
  {
    id: "dtu_14",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Đại học Duy Tân hợp tác chuyển giao chương trình Kiến trúc và Xây dựng với hệ thống đại học công lập nào của bang California (Mỹ)?",
    options: ["California State University (CSU / Cal Poly)", "Đại học Oxford", "Đại học Melbourne", "Đại học Bắc Kinh"],
    answer: 0,
    acceptedAnswers: ["csu", "cal poly", "california state"],
    explanation: "DTU hợp tác cùng California State University (CSU Fullerton / Cal Poly) cho các chương trình tiên tiến ngành Xây dựng và Kiến trúc!",
    hint: "Viết tắt là CSU / Cal Poly!"
  },
  {
    id: "dtu_15",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Đại học Duy Tân chuyển đổi từ loại hình đại học dân lập sang tư thục vào năm nào trước khi lên mô hình 'Đại học' năm 2024?",
    options: ["Năm 2015", "Năm 2005", "Năm 2010", "Năm 2022"],
    answer: 0,
    acceptedAnswers: ["2015", "nam 2015"],
    explanation: "Thành lập năm 1994 theo loại hình dân lập, trường chuyển đổi sang loại hình tư thục vào năm 2015 và đến ngày 07/10/2024 chính thức chuyển thành Đại học Duy Tân!",
    hint: "Diễn ra sau ngày thành lập (1994) đúng 21 năm!"
  }
];

// Helper to remove accents/diacritics for smart fuzzy matching
export function normalizeVietnamese(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

// Clone a riddle and shuffle its 4 options so the correct answer is evenly distributed across A/B/C/D
function prepareShuffledRiddle(riddle) {
  const indexed = riddle.options.map((text, idx) => ({
    text: text.replace(/^[A-D]\.\s*/i, '').trim(),
    isCorrect: idx === riddle.answer
  }));

  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }

  const newAnswer = indexed.findIndex(item => item.isCorrect);
  const labeledOptions = indexed.map((item, idx) => `${OPTION_LETTERS[idx]}. ${item.text}`);

  return {
    ...riddle,
    options: labeledOptions,
    answer: newAnswer >= 0 ? newAnswer : 0
  };
}

// Track recently served riddle IDs per category so users don't get repeats back-to-back
const ALLOWED_RIDDLE_CATS = new Set(['all', 'dan_gian', 'do_meo', 'toan_hoc', 'tri_thuc']);
const recentByCat = new Map();

// Get random verified riddle from bank with shuffled A/B/C/D options and anti-repeat memory
export function getRandomRiddle(category = 'all') {
  let pool = RIDDLE_BANK;
  const key = ALLOWED_RIDDLE_CATS.has(category) ? category : 'all';
  if (key !== 'all') {
    const filtered = RIDDLE_BANK.filter(r => r.catKey === key);
    if (filtered.length > 0) pool = filtered;
  }

  const recent = recentByCat.get(key) || [];
  let candidates = pool.filter(r => !recent.includes(r.id));
  if (candidates.length === 0) {
    const lastId = recent[recent.length - 1];
    candidates = pool.filter(r => r.id !== lastId);
    if (candidates.length === 0) candidates = pool;
    recentByCat.set(key, lastId ? [lastId] : []);
  }

  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  const updatedRecent = [...(recentByCat.get(key) || []), picked.id].slice(-Math.max(1, pool.length - 1));
  recentByCat.set(key, updatedRecent);

  return prepareShuffledRiddle(picked);
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWholePhrase(haystack, needle) {
  if (!haystack || !needle) return false;
  return new RegExp(`(?:^|\\s)${escapeRegExp(needle)}(?:\\s|$)`).test(haystack);
}

// Smart local evaluation of student's riddle answer
export function checkRiddleAnswer(riddle, userAnswer, { allowLetterChoice = true } = {}) {
  if (!riddle || !userAnswer) return { isCorrect: false };
  const cleanUser = normalizeVietnamese(userAnswer);
  if (!cleanUser) return { isCorrect: false };

  // 1. Explicitly check exact match against the riddle's own options first
  if (Array.isArray(riddle.options)) {
    for (let i = 0; i < riddle.options.length; i++) {
      const cleanOpt = normalizeVietnamese(String(riddle.options[i] || '').replace(/^[A-D]\.\s*/i, ''));
      if (!cleanOpt) continue;
      if (cleanUser === cleanOpt) {
        return i === riddle.answer
          ? { isCorrect: true, matched: riddle.options[i] }
          : { isCorrect: false };
      }
    }
  }

  // 2. Match against acceptedAnswers using exact / whole-word boundaries (no loose 2-char substring matches)
  const userNums = cleanUser.match(/\d+/g) || [];
  for (const acc of (riddle.acceptedAnswers || [])) {
    const cleanAcc = normalizeVietnamese(acc);
    if (!cleanAcc) continue;
    if (cleanUser === cleanAcc) {
      return { isCorrect: true, matched: acc };
    }
    const isNumericOnly = /^[\d\s]+$/.test(cleanAcc);
    if (isNumericOnly) {
      const accNums = cleanAcc.match(/\d+/g) || [];
      if (accNums.length > 0 && userNums.length === accNums.length && accNums.every((n, idx) => n === userNums[idx])) {
        return { isCorrect: true, matched: acc };
      }
      continue;
    }
    // Whole-word phrase match (min length 2 for acronyms like "ai", "csu" with strict word boundaries)
    if (cleanAcc.length >= 2 && hasWholePhrase(cleanUser, cleanAcc)) {
      return { isCorrect: true, matched: acc };
    }
    // Reverse whole-word match only when user typed a substantial portion (>=75% and >=4 chars)
    if (cleanUser.length >= 4 && cleanUser.length >= Math.ceil(cleanAcc.length * 0.75) && hasWholePhrase(cleanAcc, cleanUser)) {
      return { isCorrect: true, matched: acc };
    }
  }

  // 3. Strict A/B/C/D choice matching only (avoid matching Vietnamese words like "à", "á", "ạ")
  if (allowLetterChoice) {
    const letterMatch = cleanUser.match(/^(?:(?:dap an|phuong an|chon|cau)\s+)?([abcd])$/);
    if (letterMatch) {
      const selectedIdx = letterMatch[1].charCodeAt(0) - 97;
      if (selectedIdx === riddle.answer) {
        return { isCorrect: true, matched: `Phương án ${letterMatch[1].toUpperCase()}` };
      }
    }
  }

  return { isCorrect: false };
}
