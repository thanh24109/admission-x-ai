// Sample entries of /admin/community/content: general advice, not official school regulations.
import type { CommunityEntry } from "../lib/communityContent.ts";

export const CONTENT_DATASETS = ["Kỹ năng học tập", "Nội quy cộng đồng", "Đời sống sinh viên"];

const [STUDY, RULES, LIFE] = CONTENT_DATASETS;

const ROWS: [title: string, content: string, dataset: string, tags: string[]][] = [
  ["Đặt mục tiêu học tập cụ thể", "Mục tiêu nên mô tả kết quả rõ ràng, như giải được mười bài xác suất hoặc nhớ ba mươi từ mới, thay vì chỉ ghi chung chung là học bài.", STUDY, ["mục tiêu"]],
  ["Kiểm tra tiến độ hằng tuần", "Sau mỗi tuần, hãy xem môn nào tiến bộ, môn nào còn yếu và điều chỉnh thời lượng học thay vì giữ lịch cũ dù không hiệu quả.", STUDY, ["kế hoạch"]],
  ["Giấc ngủ và việc học", "Giấc ngủ ảnh hưởng đến khả năng tập trung và ghi nhớ. Học muộn kéo dài mà thiếu ngủ có thể làm giảm hiệu quả của ngày học tiếp theo.", STUDY, ["sức khỏe"]],
  ["Cách giữ tập trung", "Khi cần tập trung sâu, hãy tắt thông báo không cần thiết, đóng các tab không liên quan và chuẩn bị tài liệu trước khi bắt đầu.", STUDY, []],
  ["Chia nhỏ nhiệm vụ lớn", "Một nhiệm vụ lớn nên được chia thành các phần nhỏ như đọc lý thuyết, làm ví dụ, luyện bài và kiểm tra để dễ theo dõi tiến độ.", STUDY, ["kế hoạch"]],
  ["Ôn tập ngắt quãng", "Ôn lại kiến thức sau một ngày, ba ngày và một tuần giúp nhớ lâu hơn so với học dồn trong một buổi.", STUDY, ["ôn thi"]],
  ["Học nhóm hiệu quả", "Mỗi buổi học nhóm nên có mục tiêu, người điều phối và thời gian kết thúc. Từng người chuẩn bị trước một phần để cùng giải thích cho nhau.", STUDY, ["học nhóm"]],
  ["Chuẩn bị trước ngày thi", "Trước ngày thi, hãy kiểm tra lại giờ thi, phòng thi, giấy tờ cần mang theo và ngủ đủ giấc thay vì học thâu đêm.", STUDY, ["ôn thi"]],
  ["Tôn trọng thành viên khác", "Không xúc phạm, đe dọa, chế giễu hoặc đăng ảnh của người khác khi chưa được đồng ý.", RULES, ["ứng xử"]],
  ["Không quảng cáo, spam", "Không đăng quảng cáo, tin tuyển dụng không rõ nguồn gốc hoặc gửi lặp lại cùng một nội dung ở nhiều kênh.", RULES, ["spam"]],
  ["Không mời chào thi hộ, học hộ", "Mọi nội dung mua bán, mời chào thi hộ, học hộ hoặc điểm danh hộ đều không được phép trong cộng đồng.", RULES, ["gian lận"]],
  ["Bảo vệ thông tin cá nhân", "Không gửi mật khẩu, mã OTP, số căn cước hoặc thông tin tài khoản ngân hàng trong kênh chung hay tin nhắn riêng với người lạ.", RULES, ["an toàn"]],
  ["Cách báo cáo vi phạm", "Khi thấy nội dung vi phạm, hãy báo cho Mod kèm liên kết tới tin nhắn. Không tranh cãi qua lại trong kênh.", RULES, ["báo cáo"]],
  ["Nhận biết lời mời lừa đảo", "Cẩn thận với việc nhẹ lương cao, yêu cầu đặt cọc trước hoặc liên kết lạ hứa hẹn học bổng. Hãy hỏi lại nhà trường trước khi làm theo.", LIFE, ["an toàn", "lừa đảo"]],
  ["Lập ngân sách hằng tháng", "Ghi lại các khoản cố định như tiền trọ, ăn uống, đi lại, sau đó đặt giới hạn cho các khoản còn lại và xem lại vào cuối tháng.", LIFE, ["tài chính"]],
  ["Xem phòng trọ trước khi thuê", "Hãy xem phòng trực tiếp, hỏi rõ giá điện nước, giờ giấc và đọc kỹ hợp đồng trước khi đặt cọc.", LIFE, ["nhà trọ"]],
  ["Cân bằng học và làm thêm", "Nên chọn việc làm thêm có lịch ổn định, không trùng giờ học và giảm ca khi gần kỳ thi.", LIFE, ["làm thêm"]],
  ["Khi cảm thấy quá tải", "Hãy chia sẻ với bạn bè, gia đình hoặc cố vấn học tập sớm. Nghỉ ngắn và sắp xếp lại việc quan trọng trước cũng giúp giảm áp lực.", LIFE, ["sức khỏe"]],
];

export const COMMUNITY_ENTRIES: CommunityEntry[] = ROWS.map(
  ([title, content, dataset, tags], index) => ({ id: `tl-${index + 1}`, title, content, dataset, tags })
);
