// ==========================================
// KHO TÀNG CÂU ĐỐ THẦY CÚ MÈO TRI THỨC
// (Dân gian Việt Nam, Đố mẹo hài não, Toán học logic, Tri thức học đường)
// ==========================================

export const RIDDLE_BANK = [
  // ----------------------------------------------------
  // 1. 🎋 CÂU ĐỐ DÂN GIAN VIỆT NAM (FOLK RIDDLES)
  // ----------------------------------------------------
  {
    id: "dg_01",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Trùng trục như con chó thui,\nChín mắt, chín mũi, chín đuôi, chín đầu?\n(Là con gì?)",
    options: [
      "A. Con chó thui chín",
      "B. Con quái vật chín đầu",
      "C. Con rắn thần chín đuôi",
      "D. Đàn chó chín con"
    ],
    answer: 0,
    acceptedAnswers: ["con cho thui", "cho thui", "con cho chin", "cho chin", "cho"],
    explanation: "Đố chữ dân gian siêu hóm hỉnh: 'chín' ở đây là nướng chín / thui chín, chứ không phải số 9 đâu nhé! Chó chín thì mắt, mũi, đuôi, đầu đều đã chín!",
    hint: "Hãy chú ý đến chữ 'thui' và hiện tượng từ đồng âm (số 9 vs nấu chín) trong tiếng Việt!"
  },
  {
    id: "dg_02",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Vừa bằng hạt đỗ,\nĂn cỗ cả làng?\n(Là con gì?)",
    options: [
      "A. Con kiến lửa",
      "B. Con ruồi",
      "C. Con muỗi",
      "D. Con ve sầu"
    ],
    answer: 1,
    acceptedAnswers: ["con ruoi", "ruoi"],
    explanation: "Đúng là con ruồi rồi! Con ruồi bé như hạt đỗ nhưng mâm cỗ đám giỗ nào của cả làng cũng thấy nó bay vào 'ăn cỗ' chung!",
    hint: "Loài côn trùng nhỏ bé hay bay vo ve ở các bữa tiệc cỗ bàn thức ăn!"
  },
  {
    id: "dg_03",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Thân em xưa ở bụi tre,\nMùa đông xếp lại mùa hè mở ra?\n(Là cái gì?)",
    options: [
      "A. Cái quạt nan / quạt giấy",
      "B. Chiếc chiếu trúc",
      "C. Chiếc ô dù",
      "D. Đôi đũa tre"
    ],
    answer: 0,
    acceptedAnswers: ["cai quat", "quat nan", "quat giay", "quat tre", "quat"],
    explanation: "Chính xác là chiếc quạt nan tre / quạt giấy truyền thống! Mùa hè nóng bức thì mở ra xua gió mát, mùa đông rét buốt thì xếp lại cất đi!",
    hint: "Vật dụng quen thuộc làm từ nan tre dùng để tạo ra gió mát trong ngày hè oi ả!"
  },
  {
    id: "dg_04",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Cày trên đồng ruộng trắng phau,\nKhát xuống uống nước giếng sâu đen ngòm?\n(Là hành động / vật gì?)",
    options: [
      "A. Cây bút mực và trang giấy trắng",
      "B. Con trâu cày ruộng",
      "C. Người nông dân tát nước",
      "D. Chiếc máy in văn phòng"
    ],
    answer: 0,
    acceptedAnswers: ["but muc", "cay but", "viet but muc", "but may", "cay viet", "but"],
    explanation: "Hình ảnh ẩn dụ tuyệt đẹp: 'đồng ruộng trắng phau' là trang giấy, 'giếng sâu đen ngòm' là lọ mực, còn 'cày' chính là ngòi bút viết chữ!",
    hint: "Dụng cụ học tập thân thiết của học trò thời xưa khi viết chữ lên giấy!"
  },
  {
    id: "dg_05",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Dài một thước mà bước không qua?\n(Là cái gì?)",
    options: [
      "A. Cây cầu gãy",
      "B. Cái bóng của chính mình",
      "C. Sợi dây thừng",
      "D. Vết nứt trên đường"
    ],
    answer: 1,
    acceptedAnswers: ["cai bong", "bong cua minh", "bong", "bong nguoi"],
    explanation: "Cái bóng của chính mình đấy! Dù bạn có bước đi bao xa hay nhảy cao thế nào, cái bóng vẫn dính liền dưới chân, không thể nào bước qua được!",
    hint: "Thứ luôn đi theo bạn dưới ánh mặt trời hoặc ánh đèn điện ban đêm!"
  },
  {
    id: "dg_06",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Da cóc mà bọc trứng gà,\nBổ ra thơm phức, cả nhà muốn ăn?\n(Là quả gì?)",
    options: [
      "A. Quả sầu riêng",
      "B. Quả mít",
      "C. Quả mãng cầu",
      "D. Quả ổi găng"
    ],
    answer: 1,
    acceptedAnswers: ["qua mit", "trai mit", "mit"],
    explanation: "Quả mít vỏ sần sùi gai góc như da cóc, bên trong múi mít vàng ươm thơm lừng như lòng đỏ trứng gà!",
    hint: "Một loại quả mùa hè có gai nhỏ ngoài vỏ, múi màu vàng ngọt lịm và rất thơm!"
  },
  {
    id: "dg_07",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Không sơn mà đỏ, không gõ mà kêu,\nKhông khêu mà sáng, không quạt mà bay?\n(Là 4 hiện tượng thiên nhiên nào?)",
    options: [
      "A. Mặt trời, sấm sét, đom đóm, gió mây",
      "B. Lửa, tiếng đàn, ngọn nến, cánh chim",
      "C. Hoa phượng, tiếng trống, mặt trăng, con diều",
      "D. Núi lửa, thác nước, sao băng, cơn bão"
    ],
    answer: 0,
    acceptedAnswers: ["mat troi sam dom dom gio", "mat troi sam set dom dom gio may", "mat troi", "sam", "dom dom", "gio"],
    explanation: "Bốn hiện tượng kỳ thú của thiên nhiên: Mặt trời không sơn mà đỏ, sấm sét không gõ mà rền vang, đom đóm tự phát sáng và gió mây tự bay!",
    hint: "Những hiện tượng tự nhiên xuất hiện trên bầu trời và đồng quê mùa hè!"
  },
  {
    id: "dg_08",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Một mẹ mà đẻ trăm con,\nNuôi nấng vuông tròn, chết lại theo nhau?\n(Là vật gì?)",
    options: [
      "A. Hộp diêm và que diêm",
      "B. Quả lựu",
      "C. Tổ kiến",
      "D. Bắp ngô"
    ],
    answer: 0,
    acceptedAnswers: ["bao diem", "hop diem", "que diem", "diem"],
    explanation: "Bao diêm chứa hàng chục que diêm ngăn nắp ('nuôi nấng vuông tròn'). Mỗi khi quẹt cháy xong tàn que diêm là hết đời!",
    hint: "Vật dụng tạo lửa quen thuộc trong bếp của mọi gia đình!"
  },
  {
    id: "dg_09",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Đi thì đứng, đứng thì ngã?\n(Là phương tiện gì?)",
    options: [
      "A. Chiếc xe đạp",
      "B. Con tàu thủy",
      "C. Chiếc máy bay",
      "D. Chiếc xích lô"
    ],
    answer: 0,
    acceptedAnswers: ["xe dap", "chiec xe dap", "xe dap 2 banh"],
    explanation: "Chiếc xe đạp 2 bánh! Khi đạp chạy ('đi') thì giữ thăng bằng đứng thẳng, còn khi dừng lại ('đứng') mà không gạt chân chống thì sẽ bị đổ ngã!",
    hint: "Phương tiện 2 bánh dùng sức đạp của đôi chân!"
  },
  {
    id: "dg_10",
    category: "🎋 Câu Đố Dân Gian",
    catKey: "dan_gian",
    question: "Hai cô nằm nghỉ hai phòng,\nNgày thì mở cửa, đêm phòng đóng then?\n(Là bộ phận nào trên cơ thể?)",
    options: [
      "A. Đôi tai",
      "B. Đôi mắt",
      "C. Lỗ mũi",
      "D. Bàn tay"
    ],
    answer: 1,
    acceptedAnswers: ["doi mat", "mat", "hai mat", "cap mat"],
    explanation: "Đôi mắt của con người! Ban ngày thức thì mở mắt ra ngắm nhìn trời đất, ban đêm đi ngủ thì nhắm mắt lại nghỉ ngơi!",
    hint: "Cửa sổ tâm hồn trên gương mặt của bạn!"
  },

  // ----------------------------------------------------
  // 2. 🧠 ĐỐ MẸO & ĐỐ VUI HÀI NÃO (TRICK QUESTIONS)
  // ----------------------------------------------------
  {
    id: "dm_01",
    category: "🧠 Đố Mẹo Hại Não",
    catKey: "do_meo",
    question: "Cái gì người mua biết, người bán biết, nhưng người xài lại không bao giờ biết?",
    options: [
      "A. Cỗ quan tài",
      "B. Món quà sinh nhật",
      "C. Thuốc mê",
      "D. Giường bệnh"
    ],
    answer: 0,
    acceptedAnswers: ["quan tai", "co quan tai", "ao quan", "cai quan tai"],
    explanation: "Cỗ quan tài! Người mua thì biết, thợ đóng quan tài bán biết, còn người nằm bên trong xài thì đã nhắm mắt xuôi tay làm sao biết được nữa!",
    hint: "Một vật dụng đặc biệt liên quan đến chuyến đi cuối cùng của đời người!"
  },
  {
    id: "dm_02",
    category: "🧠 Đố Mẹo Hại Não",
    catKey: "do_meo",
    question: "Con gì đập thì sống, không đập thì chết?",
    options: [
      "A. Con tim",
      "B. Con muỗi",
      "C. Con rắn",
      "D. Con sóng biển"
    ],
    answer: 0,
    acceptedAnswers: ["con tim", "trai tim", "tim"],
    explanation: "Trái tim (con tim) của chúng ta! Trái tim còn đập thình thịch thì con người còn sống, tim ngừng đập thì ngưng thở!",
    hint: "Một cơ quan quan trọng co bóp liên tục suốt ngày đêm trong lồng ngực bạn!"
  },
  {
    id: "dm_03",
    category: "🧠 Đố Mẹo Hại Não",
    catKey: "do_meo",
    question: "Trong hang tối có 1 ngọn nến, 1 bếp dầu và 1 đống củi khô. Bạn chỉ có đúng 1 que diêm duy nhất. Hỏi bạn phải thắp cái gì đầu tiên?",
    options: [
      "A. Thắp ngọn nến",
      "B. Bật que diêm",
      "C. Thắp bếp dầu",
      "D. Đốt đống củi"
    ],
    answer: 1,
    acceptedAnswers: ["que diem", "quet diem", "bat que diem", "diem"],
    explanation: "Phải quẹt que diêm đầu tiên chứ! Không thắp que diêm lấy lửa thì lấy đâu ra lửa mà thắp nến hay châm bếp dầu!",
    hint: "Thứ đầu tiên bạn đang cầm trên tay để tạo ra ngọn lửa là gì?"
  },
  {
    id: "dm_04",
    category: "🧠 Đố Mẹo Hại Não",
    catKey: "do_meo",
    question: "Cái gì đen khi bạn mua nó, đỏ khi bạn dùng nó, và xám xịt khi bạn vứt nó đi?",
    options: [
      "A. Hòn than hoa / than củi",
      "B. Điếu thuốc lá",
      "C. Cục pin điện thoại",
      "D. Miếng sắt nung"
    ],
    answer: 0,
    acceptedAnswers: ["than", "hon than", "than cui", "than hoa", "cuc than"],
    explanation: "Cục than củi! Lúc mua về thì than màu đen, lúc đỏ lửa nướng thịt thì than rực đỏ, khi cháy hết thành tro tàn xám xịt rồi vứt đi!",
    hint: "Nhiên liệu đốt màu đen từ gỗ thường dùng để nướng thịt BBQ hoặc sưởi ấm!"
  },
  {
    id: "dm_05",
    category: "🧠 Đố Mẹo Hại Não",
    catKey: "do_meo",
    question: "Con cua đỏ dài 10cm chạy đua cùng con cua xanh dài 15cm. Hỏi con cua nào về đích trước?",
    options: [
      "A. Con cua xanh",
      "B. Con cua đỏ",
      "C. Cả hai con cùng về đích",
      "D. Không con nào về đích"
    ],
    answer: 0,
    acceptedAnswers: ["cua xanh", "con cua xanh"],
    explanation: "Con cua đỏ đã bị luộc chín ngắc trong nồi rồi thì làm sao mà chạy đua được nữa! Nên dĩ nhiên cua xanh sống sẽ về đích!",
    hint: "Tại sao con cua bình thường ở biển lại có màu đỏ au như vừa bước ra từ bàn nhậu?"
  },
  {
    id: "dm_06",
    category: "🧠 Đố Mẹo Hại Não",
    catKey: "do_meo",
    question: "Cái gì bạn có thể cầm được bằng tay trái nhưng không bao giờ cầm được bằng tay phải?",
    options: [
      "A. Cùi chỏ / bàn tay phải của bạn",
      "B. Chiếc đũa dài",
      "C. Bình hoa thủy tinh",
      "D. Cây bút chì"
    ],
    answer: 0,
    acceptedAnswers: ["tay phai", "ban tay phai", "cui cho tay phai", "tay phai cua ban"],
    explanation: "Bàn tay phải hoặc cùi chỏ tay phải của chính bạn! Tay phải làm sao có thể tự nắm lấy chính nó được!",
    hint: "Hãy thử dùng tay phải để tự nắm lấy khuỷu tay hoặc cổ tay của chính bên phải xem được không nhé!"
  },
  {
    id: "dm_07",
    category: "🧠 Đố Mẹo Hại Não",
    catKey: "do_meo",
    question: "Một người đi ngoài đường mưa dầm dề mà không đội mũ, không mang ô, không mặc áo mưa. Về nhà đầu người đó không ướt một cọng tóc nào. Tại sao?",
    options: [
      "A. Vì người đó bị hói đầu (không có cọng tóc nào)",
      "B. Vì người đó đi trong đường hầm",
      "C. Vì mưa chưa rơi tới đất",
      "D. Vì người đó đi ô tô"
    ],
    answer: 0,
    acceptedAnswers: ["hoi", "hoi dau", "khong co toc", "dau troc", "troc dau"],
    explanation: "Vì người đó đầu trọc / hói đầu, làm gì có cọng tóc nào trên đầu đâu mà bị ướt tóc!",
    hint: "Người này có đặc điểm về mái tóc rất đặc biệt!"
  },
  {
    id: "dm_08",
    category: "🧠 Đố Mẹo Hại Não",
    catKey: "do_meo",
    question: "Từ nào trong tiếng Việt mà tất cả 100 triệu người dân Việt Nam đều phát âm là 'Sai'?",
    options: [
      "A. Từ 'Sai'",
      "B. Từ 'Lỗi'",
      "C. Từ 'Nhầm'",
      "D. Từ 'Không'"
    ],
    answer: 0,
    acceptedAnswers: ["sai", "tu sai", "chu sai"],
    explanation: "Chính là từ 'Sai' chứ còn từ nào nữa! Đọc từ 'Sai' thì phát âm đúng chuẩn là 'Sai' rồi!",
    hint: "Một câu đố chữ thú vị, đối lập với từ 'Đúng'!"
  },
  {
    id: "dm_09",
    category: "🧠 Đố Mẹo Hại Não",
    catKey: "do_meo",
    question: "Quần gì rộng lớn và mênh mông nhất thế giới?",
    options: [
      "A. Quần đảo",
      "B. Quần bò",
      "C. Quần đùi",
      "D. Quần tụ"
    ],
    answer: 0,
    acceptedAnswers: ["quan dao", "cac quan dao"],
    explanation: "Quần đảo (như Quần đảo Hoàng Sa, Trường Sa)! Tập hợp bao nhiêu hòn đảo giữa đại dương mênh mông bạt ngàn thì không quần nào rộng bằng!",
    hint: "Tập hợp các hòn đảo ở ngoài khơi xa được gọi là gì?"
  },
  {
    id: "dm_10",
    category: "🧠 Đố Mẹo Hại Não",
    catKey: "do_meo",
    question: "Loại đồ uống giải khát nào chứa cả Sắt (Fe) và Canxi (Ca)?",
    options: [
      "A. Cà phê (Ca-Fe)",
      "B. Sữa chua",
      "C. Nước khoáng",
      "D. Nước tăng lực"
    ],
    answer: 0,
    acceptedAnswers: ["ca phe", "cafe", "coffee"],
    explanation: "Cà phê (viết tắt là CaFe)! Canxi là Ca, Sắt là Fe trong bảng tuần hoàn hóa học. Rất giàu khoáng chất luôn!",
    hint: "Thức uống thơm nồng giúp sinh viên thức đêm chạy deadline bài tập!"
  },

  // ----------------------------------------------------
  // 3. 🔢 ĐỐ TOÁN HỌC & TƯ DUY LOGIC (MATH & LOGIC PUZZLES)
  // ----------------------------------------------------
  {
    id: "th_01",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Trên đĩa có 3 quả táo. Bạn lấy đi 2 quả táo. Hỏi BẠN hiện đang có bao nhiêu quả táo?",
    options: [
      "A. 2 quả táo",
      "B. 1 quả táo",
      "C. 3 quả táo",
      "D. 0 quả táo"
    ],
    answer: 0,
    acceptedAnswers: ["2", "2 qua", "2 qua tao", "hai", "hai qua"],
    explanation: "Bạn vừa lấy đi 2 quả táo, vậy thì trong tay BẠN đang có 2 quả táo! Trên đĩa mới còn lại 1 quả nhé!",
    hint: "Câu hỏi hỏi 'BẠN có bao nhiêu quả', chứ không hỏi trên đĩa còn lại bao nhiêu quả đâu nha!"
  },
  {
    id: "th_02",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Một đàn vịt bơi ngang sông: 1 con vịt đi trước 2 con vịt, 1 con vịt đi giữa 2 con vịt, 1 con vịt đi sau 2 con vịt. Hỏi đàn vịt có ít nhất mấy con?",
    options: [
      "A. 3 con vịt",
      "B. 4 con vịt",
      "C. 5 con vịt",
      "D. 6 con vịt"
    ],
    answer: 0,
    acceptedAnswers: ["3", "3 con", "3 con vit", "ba", "ba con"],
    explanation: "Chỉ cần 3 con vịt bơi thẳng hàng nối đuôi nhau: Con thứ nhất đi trước 2 con sau, con thứ hai đi giữa 2 con, con thứ ba đi sau 2 con trước!",
    hint: "Hãy thử xếp các con vịt thành một hàng dọc xem sao!"
  },
  {
    id: "th_03",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Hai người cha và hai người con cùng rủ nhau đi câu cá. Mỗi người câu được đúng 1 con cá. Nhưng khi đếm lại giỏ chỉ có đúng 3 con cá. Tại sao?",
    options: [
      "A. Vì có 3 người: Ông nội, Bố và Con trai",
      "B. Vì 1 con cá bị rơi xuống sông",
      "C. Vì 1 người câu trượt",
      "D. Vì có 2 người chung 1 cần câu"
    ],
    answer: 0,
    acceptedAnswers: ["ong bo con", "ong noi bo va con", "3 nguoi", "ong bo con trai"],
    explanation: "Chỉ có 3 người: Ông nội, Bố và Con trai! Người Bố vừa là con của Ông nội, vừa là cha của người Con trai, nên đủ 2 người cha và 2 người con!",
    hint: "Quan hệ gia đình 3 thế hệ liền kề nhau!"
  },
  {
    id: "th_04",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Cần tối thiểu bao nhiêu nhát cưa để cắt một cây gỗ dài thành 5 khúc bằng nhau?",
    options: [
      "A. 4 nhát cưa",
      "B. 5 nhát cưa",
      "C. 3 nhát cưa",
      "D. 6 nhát cưa"
    ],
    answer: 0,
    acceptedAnswers: ["4", "4 nhat", "4 nhat cua", "bon", "bon nhat"],
    explanation: "Chỉ cần 4 nhát cưa! Cắt 1 nhát chia làm 2, cắt 4 nhát sẽ chia cây gỗ thành 5 khúc!",
    hint: "Số đoạn được tạo ra luôn nhiều hơn số nhát cắt là 1!"
  },
  {
    id: "th_05",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Một đám bèo nở trên mặt hồ, mỗi ngày diện tích bèo tăng gấp đôi. Đến ngày thứ 20 thì bèo phủ kín mặt hồ. Hỏi đến ngày thứ bao nhiêu thì bèo phủ nửa hồ?",
    options: [
      "A. Ngày thứ 19",
      "B. Ngày thứ 10",
      "C. Ngày thứ 18",
      "D. Ngày thứ 5"
    ],
    answer: 0,
    acceptedAnswers: ["19", "ngay 19", "ngay thu 19", "muoi chin"],
    explanation: "Ngày thứ 19! Vì mỗi ngày bèo tăng gấp đôi, nên ngày 19 bèo chiếm 1/2 mặt hồ, sang ngày 20 gấp đôi lên là phủ kín toàn bộ mặt hồ!",
    hint: "Tư duy ngược từ ngày 20 trở về trước 1 ngày!"
  },
  {
    id: "th_06",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Có 10 con chim đậu trên cành cây. Bác thợ săn giương súng bắn chết 1 con rơi xuống đất. Hỏi trên cành cây còn lại mấy con chim?",
    options: [
      "A. 0 con chim",
      "B. 9 con chim",
      "C. 1 con chim",
      "D. 8 con chim"
    ],
    answer: 0,
    acceptedAnswers: ["0", "0 con", "khong con nao", "bay het", "khong con"],
    explanation: "Không còn con nào trên cành! Tiếng súng nổ 'ĐOÀNG' một phát làm 9 con chim còn lại hoảng sợ bay mất sạch rồi!",
    hint: "Loài chim khi nghe tiếng súng nổ lớn thì phản xạ tự nhiên của chúng sẽ làm gì?"
  },
  {
    id: "th_07",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Một người thợ xây mất 10 ngày để hoàn thành một bức tường. Hỏi 5 người thợ xây bức tường đó mất bao nhiêu ngày?",
    options: [
      "A. 0 ngày (Bức tường đã được xây xong rồi)",
      "B. 2 ngày",
      "C. 5 ngày",
      "D. 1 ngày"
    ],
    answer: 0,
    acceptedAnswers: ["0", "0 ngay", "xay xong roi", "da xay xong", "khong ngay"],
    explanation: "0 ngày! Bức tường đó người thợ thứ nhất đã xây xong xuôi rồi thì 5 người thợ kia cần gì phải xây lại nữa!",
    hint: "Đọc thật kỹ đề: 'bức tường đó' đã ở trạng thái nào rồi?"
  },
  {
    id: "th_08",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Gia đình nhà Lan có 4 chị em gái. Ba người đầu tên là: Xuân, Hạ, Thu. Hỏi người con gái thứ tư tên là gì?",
    options: [
      "A. Tên là Lan",
      "B. Tên là Đông",
      "C. Tên là Mùa",
      "D. Tên là Tết"
    ],
    answer: 0,
    acceptedAnswers: ["lan", "ten lan", "la lan"],
    explanation: "Đầu câu đã nói rõ: 'Gia đình nhà Lan có 4 chị em gái', nên người thứ tư dĩ nhiên tên là Lan chứ không phải là Đông đâu nha!",
    hint: "Đọc ngay từ đầu tiên của câu đố!"
  },
  {
    id: "th_09",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Nếu 1 con gà đẻ 1 quả trứng trong 1 ngày, thì 10 con gà sẽ đẻ được bao nhiêu quả trứng trong 10 ngày?",
    options: [
      "A. 100 quả trứng",
      "B. 10 quả trứng",
      "C. 50 quả trứng",
      "D. 20 quả trứng"
    ],
    answer: 0,
    acceptedAnswers: ["100", "100 qua", "100 qua trung", "mot tram"],
    explanation: "Mỗi con gà đẻ 1 ngày được 1 trứng. Vậy 10 con gà trong 1 ngày đẻ được 10 trứng. Trong 10 ngày sẽ đẻ được: 10 x 10 = 100 quả trứng!",
    hint: "Tính số trứng cả đàn đẻ trong 1 ngày, sau đó nhân với số ngày!"
  },
  {
    id: "th_10",
    category: "🔢 Toán Học & Logic",
    catKey: "toan_hoc",
    question: "Bác tài xế lái một chiếc xe buýt chở 15 hành khách. Trạm 1: 5 người xuống, 2 người lên. Trạm 2: 3 người xuống, 4 người lên. Hỏi bác tài xế mắt màu gì?",
    options: [
      "A. Màu mắt của chính bạn (vì bạn là tài xế)",
      "B. Màu đen",
      "C. Màu nâu",
      "D. Màu xanh"
    ],
    answer: 0,
    acceptedAnswers: ["mat cua ban", "mau mat cua ban", "chinh ban", "mau mat ban"],
    explanation: "Màu mắt của bạn! Ngay câu đầu: 'Bác tài xế lái một chiếc xe buýt...' thì chính bạn đang đóng vai bác tài xế đấy!",
    hint: "Bạn chính là người đang cầm lái chuyến xe đó!"
  },

  // ----------------------------------------------------
  // 4. 🎓 TRI THỨC ĐẠI HỌC DUY TÂN & HỌC ĐƯỜNG (DTU CAMPUS & TRIVIA)
  // ----------------------------------------------------
  {
    id: "dtu_01",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Đại học Duy Tân (DTU) được thành lập vào ngày tháng năm nào và là trường đại học ngoài công lập đầu tiên của miền Trung?",
    options: [
      "A. 11/11/1994",
      "B. 19/05/1995",
      "C. 02/09/1997",
      "D. 20/11/2000"
    ],
    answer: 0,
    acceptedAnswers: ["11/11/1994", "11/11", "1994", "ngay 11 thang 11 nam 1994"],
    explanation: "Đại học Duy Tân được thành lập vào ngày 11/11/1994 theo Quyết định của Thủ tướng Chính phủ, là trường ĐH tư thục đầu tiên tại miền Trung!",
    hint: "Ngày tứ quý 1 (11/11) vào năm 1994!"
  },
  {
    id: "dtu_02",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Vào ngày 07/10/2024, Đại học Duy Tân đã đạt bước ngoặt lịch sử quan trọng nào theo Quyết định 1110/QĐ-TTg của Thủ tướng Chính phủ?",
    options: [
      "A. Chính thức chuyển đổi mô hình từ 'Trường Đại học' thành 'Đại học Duy Tân'",
      "B. Mở thêm cơ sở quốc tế tại Singapore",
      "C. Thành lập bệnh viện đa khoa đầu tiên",
      "D. Đổi tên thành Đại học Quốc tế Đà Nẵng"
    ],
    answer: 0,
    acceptedAnswers: ["chuyen doi thanh dai hoc", "dai hoc duy tan", "dai hoc", "chuyen doi mo hinh"],
    explanation: "Ngày 07/10/2024, Thủ tướng ký QĐ chuyển đổi thành 'Đại học Duy Tân' - đại học thứ 8 của Việt Nam và là đại học tư thục ĐẦU TIÊN của cả nước chuyển sang mô hình Đại học đa trường thành viên!",
    hint: "Chuyển từ mô hình Trường ĐH đơn lẻ sang mô hình 'Đại học' đa thành viên (University)!"
  },
  {
    id: "dtu_03",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Khẩu hiệu (Slogan) mang tính định hướng phát triển của Đại học Duy Tân là gì?",
    options: [
      "A. Bản lĩnh Việt Nam - Đổi mới, Sáng tạo, Vươn tầm cao!",
      "B. Vững bước tương lai, Tự hào tri thức Việt",
      "C. Nơi ươm mầm tài năng khoa học kỹ thuật",
      "D. Tiên phong hội nhập, Khát vọng vươn xa"
    ],
    answer: 0,
    acceptedAnswers: ["ban linh viet nam", "doi moi sang tao vuon tam cao", "ban linh viet nam doi moi sang tao vuon tam cao"],
    explanation: "Slogan chính thức của DTU là: 'Bản lĩnh Việt Nam - Đổi mới, Sáng tạo, Vươn tầm cao!' thể hiện bản lĩnh dân tộc và khát vọng hội nhập toàn cầu.",
    hint: "Bắt đầu bằng 4 chữ 'Bản lĩnh Việt Nam'!"
  },
  {
    id: "dtu_04",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Triết lý giáo dục của Đại học Duy Tân gồm 5 giá trị cốt lõi nào?",
    options: [
      "A. Nhân văn - Dân tộc - Dân chủ - Đổi mới - Sáng tạo",
      "B. Kỷ cương - Tình thương - Trách nhiệm - Đoàn kết - Phát triển",
      "C. Đạo đức - Trí tuệ - Nghị lực - Tiên phong - Hội nhập",
      "D. Thấu cảm - Chuyên cần - Tinh hoa - Bứt phá - Toàn diện"
    ],
    answer: 0,
    acceptedAnswers: ["nhan van dan toc dan chu doi moi sang tao", "nhan van", "5 gia tri"],
    explanation: "5 giá trị cốt lõi làm nên triết lý giáo dục Duy Tân: Nhân văn - Dân tộc - Dân chủ - Đổi mới - Sáng tạo!",
    hint: "Khởi đầu bằng hai giá trị 'Nhân văn' và 'Dân tộc'!"
  },
  {
    id: "dtu_05",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Ai là Nhà giáo Ưu tú, người sáng lập và giữ cương vị Chủ tịch Hội đồng Trường Đại học Duy Tân?",
    options: [
      "A. NGƯT. Lê Công Cơ",
      "B. GS. TS. Lê Đức Toàn",
      "C. TS. Lê Nguyên Bảo",
      "D. PGS. TS. Nguyễn Ngọc Minh"
    ],
    answer: 0,
    acceptedAnswers: ["le cong co", "ngut le cong co", "thay le cong co"],
    explanation: "NGƯT. Lê Công Cơ là người sáng lập kiêm Chủ tịch Hội đồng trường, người đã dành trọn tâm huyết xây dựng và dẫn dắt Duy Tân từ những ngày đầu gian khó!",
    hint: "Vị thầy giáo tiền bối mang họ Lê, người gắn liền với phong trạo HSSV miền Trung!"
  },
  {
    id: "dtu_06",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Trụ sở trung tâm và cơ sở chính của Đại học Duy Tân tọa lạc tại địa chỉ nào tại TP. Đà Nẵng?",
    options: [
      "A. Số 254 Nguyễn Văn Linh, Q. Thanh Khê",
      "B. Số 03 Quang Trung, Q. Hải Châu",
      "C. KĐT Hòa Khánh Nam, Q. Liên Chiểu",
      "D. Số 209 Phan Thanh, Q. Thanh Khê"
    ],
    answer: 0,
    acceptedAnswers: ["254 nguyen van linh", "nguyen van linh", "254"],
    explanation: "Số 254 Nguyễn Văn Linh là trụ sở chính của Đại học Duy Tân, nằm ngay tuyến đường tài chính - thương mại sầm uất bậc nhất thành phố Đà Nẵng!",
    hint: "Tuyến đường huyết mạch nối từ Sân bay Quốc tế đến Cầu Rồng!"
  },
  {
    id: "dtu_07",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Cơ sở 03 Quang Trung của Đại học Duy Tân nổi tiếng là trung tâm công nghệ cao dành riêng cho khối ngành nào?",
    options: [
      "A. Khoa học Máy tính & Công nghệ Thông tin (SCA)",
      "B. Khoa Y - Dược và Y tế cộng đồng",
      "C. Du lịch & Nghệ thuật ẩm thực",
      "D. Kiến trúc & Nông nghiệp công nghệ cao"
    ],
    answer: 0,
    acceptedAnswers: ["khoa hoc may tinh", "cong nghe thong tin", "sca", "cntt", "it"],
    explanation: "Cơ sở 03 Quang Trung với tòa nhà 8 tầng hiện đại là 'thủ phủ' của Trường Khoa học Máy tính (SCA), nơi đào tạo kỹ sư phần mềm, AI và an ninh mạng!",
    hint: "Khối ngành về lập trình, mạng, máy tính và trí tuệ nhân tạo!"
  },
  {
    id: "dtu_08",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Đại học Duy Tân là trường ĐH ngoài công lập đầu tiên tại Việt Nam đạt chuẩn kiểm định chất lượng quốc tế ABET (Hoa Kỳ) danh giá cho khối ngành nào?",
    options: [
      "A. Kỹ thuật Mạng & Hệ thống Thông tin",
      "B. Bác sĩ Đa khoa & Dược học",
      "C. Quản trị Khách sạn & Nhà hàng",
      "D. Ngôn ngữ Anh & Ngôn ngữ Hàn"
    ],
    answer: 0,
    acceptedAnswers: ["ky thuat mang", "he thong thong tin", "abet", "mang"],
    explanation: "ABET (Accreditation Board for Engineering and Technology) là chuẩn kiểm định kỹ thuật - công nghệ hàng đầu thế giới từ Mỹ mà DTU đã xuất sắc đạt được!",
    hint: "Ngành thuộc khối Kỹ thuật và Công nghệ phần cứng / mạng máy tính!"
  },
  {
    id: "dtu_09",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Khối ngành Du lịch & Khách sạn (HTi) của Đại học Duy Tân đạt chứng nhận kiểm định chất lượng quốc tế danh giá nào của Liên Hợp Quốc?",
    options: [
      "A. UNWTO.TedQual",
      "B. ISO 9001:2015",
      "C. AACSB International",
      "D. AUN-QA Star"
    ],
    answer: 0,
    acceptedAnswers: ["unwto", "tedqual", "unwto tedqual"],
    explanation: "UNWTO.TedQual là kiểm định du lịch danh giá nhất hành tinh do Tổ chức Du lịch Thế giới của Liên Hợp Quốc cấp, bảo chứng chất lượng đào tạo quốc tế của HTi - Duy Tân!",
    hint: "Có tên viết tắt của Tổ chức Du lịch Thế giới Liên Hợp Quốc (UNWTO)!"
  },
  {
    id: "dtu_10",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Trong bảng xếp hạng đại học thế giới QS World University Rankings 2025, Đại học Duy Tân vinh dự đứng ở thứ hạng nào?",
    options: [
      "A. Hạng =482 thế giới (Top 500 thế giới)",
      "B. Hạng 1200 thế giới",
      "C. Hạng 2500 thế giới",
      "D. Hạng 4000 thế giới"
    ],
    answer: 0,
    acceptedAnswers: ["482", "top 500", "hang 482"],
    explanation: "Đại học Duy Tân xuất sắc ghi tên trong Top 500 đại học thế giới với vị trí thứ =482 trong bảng xếp hạng danh giá QS World University Rankings 2025!",
    hint: "Xếp thứ 48x (Top 500 thế giới)!"
  },
  {
    id: "dtu_11",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Trung tâm mô phỏng Y khoa MedSIM đẳng cấp quốc tế của Đại học Duy Tân được đặt tại cơ sở nào?",
    options: [
      "A. Cơ sở Hòa Khánh Nam",
      "B. Cơ sở 254 Nguyễn Văn Linh",
      "C. Cơ sở 03 Quang Trung",
      "D. Cơ sở 209 Phan Thanh"
    ],
    answer: 0,
    acceptedAnswers: ["hoa khanh nam", "hoa khanh", "co so hoa khanh nam"],
    explanation: "Trung tâm mô phỏng Y khoa MedSIM hiện đại bậc nhất Việt Nam được đặt tại Cơ sở Hòa Khánh Nam, hỗ trợ sinh viên Y đa khoa thực hành tiền lâm sàng trực quan!",
    hint: "Khuôn viên sinh thái xanh rộng lớn ở phía tây bắc thành phố Đà Nẵng!"
  },
  {
    id: "dtu_12",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Hiện nay, Đại học Duy Tân có tổng cộng bao nhiêu trường và viện đào tạo thành viên (Schools/Colleges)?",
    options: [
      "A. 6 Trường thành viên",
      "B. 3 Trường thành viên",
      "C. 10 Trường thành viên",
      "D. 12 Trường thành viên"
    ],
    answer: 0,
    acceptedAnswers: ["6", "6 truong", "sau truong"],
    explanation: "Đại học Duy Tân có 6 trường thành viên: Khoa học Máy tính (SCA), Công nghệ (SET), Kinh tế (SBE), Du lịch (HTi), Y Dược (CMP), và Khoa học Xã hội & Ngôn ngữ!",
    hint: "Một số chẵn bằng nửa tá (nửa tá = 6)!"
  },
  {
    id: "dtu_13",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "CLB tiếng Anh năng động và nổi tiếng của sinh viên Đại học Duy Tân có tên viết tắt là gì?",
    options: [
      "A. DEC (Duy Tan English Club)",
      "B. AEC (Action English Club)",
      "C. TEC (Tech English Club)",
      "D. VEC (Viet English Club)"
    ],
    answer: 0,
    acceptedAnswers: ["dec", "duy tan english club"],
    explanation: "DEC (Duy Tan English Club) là cái nôi rèn luyện phản xạ tiếng Anh, kỹ năng thuyết trình và giao lưu quốc tế của các bạn sinh viên DTU!",
    hint: "Viết tắt của Duy Tan English Club!"
  },
  {
    id: "dtu_14",
    category: "🎓 Tri Thức Duy Tân",
    catKey: "tri_thuc",
    question: "Kỹ thuật Pomodoro tiêu chuẩn tích hợp trong phòng học 3D Cozy Campus hỗ trợ sinh viên chu kỳ học tập ra sao?",
    options: [
      "A. 25 phút tập trung cao độ, sau đó nghỉ ngắn 5 phút",
      "B. Học liên tục 3 tiếng không nghỉ",
      "C. Học 10 phút nghỉ 30 phút",
      "D. Vừa học vừa xem video ca nhạc"
    ],
    answer: 0,
    acceptedAnswers: ["25", "25 phut", "pomodoro", "25 phut tap trung"],
    explanation: "Kỹ thuật Pomodoro chuẩn gồm 25 phút tập trung cao độ, sau đó nghỉ ngắn 5 phút để não bộ tái tạo năng lượng và ghi nhớ sâu kiến thức!",
    hint: "Chu kỳ 25 phút tập trung cao độ!"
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

// Get random riddle from bank, optionally filtered by category
export function getRandomRiddle(category = 'all') {
  let pool = RIDDLE_BANK;
  if (category && category !== 'all') {
    const filtered = RIDDLE_BANK.filter(r => r.catKey === category);
    if (filtered.length > 0) pool = filtered;
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

// Smart local evaluation of student's riddle answer
export function checkRiddleAnswer(riddle, userAnswer) {
  if (!riddle || !userAnswer) return { isCorrect: false };
  const cleanUser = normalizeVietnamese(userAnswer);

  // 1. Check against accepted answers
  for (const acc of (riddle.acceptedAnswers || [])) {
    const cleanAcc = normalizeVietnamese(acc);
    if (cleanUser.includes(cleanAcc) || cleanAcc.includes(cleanUser)) {
      return { isCorrect: true, matched: acc };
    }
  }

  // 2. Check if user typed option letters (e.g. "A", "chọn A", "đáp án B")
  const letterMatch = cleanUser.match(/\b([abcd])\b/);
  if (letterMatch) {
    const selectedIdx = letterMatch[1].charCodeAt(0) - 97;
    if (selectedIdx === riddle.answer) {
      return { isCorrect: true, matched: `Phương án ${letterMatch[1].toUpperCase()}` };
    }
  }

  return { isCorrect: false };
}
