# Tình huống và pain point học vụ của sinh viên

> Ghi chú brainstorm (2026-12-04) để định hướng mở rộng chatbot học vụ. Đi kèm
> [FEATURE_BACKLOG.md](FEATURE_BACKLOG.md) và [../tickets/PLAN.md](../tickets/PLAN.md).
> Tỉ lệ các dạng câu hỏi là ước lượng theo kinh nghiệm chung, chưa đo trên dữ liệu EPU.

**Nhận định chính:** chatbot hiện chỉ làm tốt một việc, là tra một đoạn quy chế rồi trích lại. Phần lớn câu hỏi của
sinh viên lại cần thêm ngữ cảnh cá nhân, phép tính, thời hạn, thủ tục hoặc quyết định của cán bộ.

## 1. Sáu dạng câu hỏi

| Dạng | Ví dụ | Chatbot hiện tại |
|---|---|---|
| **A. Hỏi quy định chung** | "Điều kiện học bổng loại giỏi là gì?" | ✅ Làm được, nếu đã có tài liệu |
| **B. Áp quy định vào trường hợp của mình** | "GPA em 2.4, nợ 2 môn thì có bị cảnh báo học vụ không?" | ❌ Không biết dữ liệu sinh viên, không tính toán |
| **C. Hỏi thủ tục** | "Muốn bảo lưu thì nộp gì, ở đâu, mấy ngày có kết quả?" | ⚠️ Chỉ đúng khi văn bản ghi đủ quy trình |
| **D. Hỏi thời hạn** | "Bao giờ hết hạn đăng ký học phần kỳ này?" | ❌ Không có lịch, thông báo theo đợt |
| **E. Trường hợp ngoại lệ, cần cán bộ quyết** | "Em ốm nằm viện đúng hôm thi, giờ làm sao?" | ❌ Chỉ chuyển cán bộ, mà phần chuyển cán bộ chưa lưu thật |
| **F. Hỏi theo trạng thái hồ sơ** | "Đơn phúc khảo của em đến đâu rồi?" | ❌ Chưa có hồ sơ hay ticket |

Ước lượng: dạng A chỉ chiếm khoảng 30–40% câu hỏi thực tế.

## 2. Tình huống theo vòng đời sinh viên

### ① Tân sinh viên
- Không biết lấy tài khoản cổng sinh viên, email trường, thẻ sinh viên ở đâu.
- Không biết chương trình đào tạo có bao nhiêu tín chỉ, môn nào bắt buộc.
- Không biết cố vấn học tập của mình là ai.
- *Pain point:* không biết hỏi ai, hỏi phòng nào.

### ② Đăng ký học phần (nhiều câu hỏi nhất mỗi kỳ)
- Lớp đầy, trùng lịch, chưa qua môn tiên quyết nên không đăng ký được.
- Được đăng ký tối thiểu, tối đa bao nhiêu tín chỉ? Học vượt được không?
- Học lại và học cải thiện khác nhau thế nào? Điểm nào được tính?
- Rút học phần hạn chót khi nào, có được hoàn học phí không?
- *Pain point:* hạn rất ngắn, quy định nằm rải rác, hệ thống đăng ký báo lỗi khó hiểu.

### ③ Học phí và tài chính
- Kỳ này phải nộp bao nhiêu? Nộp muộn thì bị gì (khóa tài khoản, cấm thi)?
- Miễn giảm học phí cho đối tượng chính sách hoặc hộ nghèo cần giấy tờ gì?
- Xin giấy xác nhận sinh viên để vay vốn ngân hàng chính sách.
- *Pain point:* liên quan tiền và hạn chót, sợ sai.

### ④ Thi cử
- Lịch thi trùng nhau. Ốm đúng ngày thi thì xin hoãn thế nào?
- Vắng quá số buổi thì có bị cấm thi không?
- Điểm có vẻ bị nhập sai: phúc khảo trong bao lâu, tốn phí không?
- *Pain point:* dạng E điển hình, cần cán bộ xử lý, chatbot chỉ hướng dẫn bước đầu.

### ⑤ Điểm, xếp loại, cảnh báo học vụ (nhiều lo lắng nhất)
- GPA của em là bao nhiêu, xếp loại gì? Cần bao nhiêu điểm nữa để lên loại khá?
- Em có bị cảnh báo học vụ hay buộc thôi học không?
- Điểm chữ đổi sang thang 4 thế nào?
- *Pain point:* phải tự tính, sợ bị "đuổi học" nhưng không biết mình đang ở mức nào.

### ⑥ Học bổng, rèn luyện, khen thưởng
- Với điểm như của em thì có đủ điều kiện học bổng khuyến khích học tập không?
- Điểm rèn luyện được tính thế nào, cần minh chứng gì?
- *Pain point:* điều kiện ghép nhiều tiêu chí (GPA, điểm rèn luyện, số tín chỉ, không nợ môn).

### ⑦ Thay đổi việc học
- Bảo lưu, nghỉ học tạm thời, đi nghĩa vụ quân sự.
- Chuyển ngành, chuyển trường, học song ngành, văn bằng 2.
- Thôi học rồi quay lại học tiếp.
- *Pain point:* ít gặp nhưng hậu quả lớn, thủ tục dài, qua nhiều phòng ban.

### ⑧ Đồ án và tốt nghiệp
- Điều kiện được nhận đồ án, thực tập.
- Chuẩn đầu ra ngoại ngữ, tin học: chứng chỉ nào được công nhận?
- Đợt xét tốt nghiệp khi nào? Em còn thiếu gì để tốt nghiệp?
- Bao giờ nhận bằng, xin bảng điểm và bản sao bằng ở đâu?
- *Pain point:* câu "em còn thiếu gì" cần đối chiếu chương trình đào tạo với bảng điểm cá nhân.

### ⑨ Giấy tờ hành chính
- Giấy xác nhận sinh viên (hoãn nghĩa vụ quân sự, vay vốn, xin việc).
- Cấp lại thẻ sinh viên, sửa sai thông tin cá nhân.
- *Pain point:* việc đơn giản nhưng phải lên tận phòng, xếp hàng, chờ.

### ⑩ Hoàn cảnh đặc biệt
- Gia đình khó khăn đột xuất, vấn đề sức khỏe hoặc tâm lý.
- *Pain point:* cần chuyển đúng người ngay; chatbot không được trả lời máy móc.

## 3. Vì sao chatbot hiện tại "không hiểu đúng"

1. **Thiếu dữ liệu thật.** 14/22 tài liệu là bản mẫu AI sinh ra. Chủ đề chưa có văn bản (học phí, thi cử, bảo lưu,
   tốt nghiệp…) thì không thể trả lời.
2. **Không biết người hỏi là ai.** Quy chế khác nhau theo khóa, hệ (chính quy, liên thông) và ngành; chatbot không biết
   nên trả lời chung chung hoặc lấy nhầm văn bản.
3. **Router phân loại theo kỹ thuật, không theo nghiệp vụ.** 4 nhãn (đơn giản / nhiều bước / ngoài phạm vi / chưa rõ)
   không cho biết câu hỏi thuộc "đăng ký học phần" hay "phúc khảo", nên không có cách xử lý riêng cho từng nhóm.
4. **Lệch từ ngữ.** Sinh viên nói "rớt môn, nợ môn, bị đuổi học, học trả nợ"; văn bản viết "không đạt, buộc thôi học,
   học lại". Thiếu từ điển đồng nghĩa thì tìm kiếm lấy sai đoạn.
5. **Không biết hỏi lại để lấy thông tin còn thiếu.** "Em có được học bổng không?" cần hỏi GPA, điểm rèn luyện, số môn
   nợ; hiện chỉ có kiểu hỏi lại chung "câu chưa rõ".
6. **Không tính toán, không biết thời gian.** Dạng B và D bắt buộc cần công cụ tính và lịch học vụ.
7. **Không có lối ra khi bí.** Dạng E và F cần ticket thật (vòng ticket khép kín).

## 4. Từ pain point ra hướng mở rộng

| Pain point | Hướng giải quyết | Giải quyết dạng |
|---|---|---|
| Thiếu dữ liệu, không biết chủ đề nào trống | **Ma trận phủ chủ đề**: chủ đề × có văn bản × có FAQ × có câu kiểm thử | A |
| Không biết người hỏi là ai | **Hồ sơ sinh viên** (khóa, hệ, ngành) gắn vào truy vấn và bộ lọc tìm kiếm | A, B |
| Router không hiểu nghiệp vụ | **Bộ intent học vụ** khoảng 30–40 nhóm, mỗi intent có cách xử lý riêng | Tất cả |
| Lệch từ ngữ | **Từ điển thuật ngữ** cách nói sinh viên ↔ từ trong văn bản, dùng mở rộng truy vấn | A |
| Thiếu thông tin trong câu hỏi | **Hỏi lại có chủ đích** theo danh sách thông tin cần của từng intent | B, C |
| Phải tự tính | **Công cụ tính** GPA, cảnh báo học vụ, học bổng, điều kiện tốt nghiệp (tool cho agent) | B |
| Lỡ hạn chót | **Lịch học vụ và nhắc hạn** chủ động | D |
| Ngoại lệ, thủ tục | **Vòng ticket khép kín** kèm hướng dẫn thủ tục từng bước (checklist giấy tờ, phòng ban) | C, E, F |
| Câu hỏi lặp lại cho cán bộ | Ticket đã giải quyết → đề xuất thành FAQ hoặc văn bản mới | Tất cả |

## 5. Đề xuất trọng tâm cho đồ án

1. **Bộ intent học vụ kèm hồ sơ sinh viên**: phần giúp chatbot "hiểu đúng".
2. **Công cụ tính học vụ**: chatbot "suy luận" được trên trường hợp cụ thể của sinh viên.
3. **Vòng ticket khép kín**: chatbot có lối ra khi không trả lời được, và hệ thống tự học từ ticket đã giải quyết.

Ba hướng nối với nhau thành một câu chuyện khi bảo vệ: *hiểu đúng → suy luận đúng → khi bí thì chuyển người và học lại*.
