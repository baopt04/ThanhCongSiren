import { memo } from "react";
import "./PartnersSection.css";

import logoQdndvn from "../../../../assets/images/logo_partner/Logo_QĐNDVN.png";
import logoEvnHoaBinh from "../../../../assets/images/logo_partner/logo_evnhoabinh.png";
import logoEvnTuyenQuang from "../../../../assets/images/logo_partner/logo_evntuyenquang.png";
import logoSongDa from "../../../../assets/images/logo_partner/Logo_songda.png";
import logoSongDa5 from "../../../../assets/images/logo_partner/logo_songda5.png";
import logoXuanThien from "../../../../assets/images/logo_partner/logo_xuanthiengroup.png";
import logoSci from "../../../../assets/images/logo_partner/logo_SCI.png";
import logoThangLong from "../../../../assets/images/logo_partner/logo_thanglong.png";
import logoTanNam from "../../../../assets/images/logo_partner/logo_tannam.png";
import logoTanVietMy from "../../../../assets/images/logo_partner/logo_tanvietmy.png";
import logoCpsc from "../../../../assets/images/logo_partner/logo_CPSC.png";
import logoTamDaoGolf from "../../../../assets/images/logo_partner/logo_tamdaogofl.png";
import logoThanhLanhGolf from "../../../../assets/images/logo_partner/logo_thanhlanhgolf.png";

const PARTNER_LOGOS = [
  { name: "Quân đội Nhân dân Việt Nam", src: logoQdndvn, ratio: "square" },
  { name: "Thủy điện Hòa Bình (EVN)", src: logoEvnHoaBinh, ratio: "medium" },
  { name: "Thủy điện Tuyên Quang (EVN)", src: logoEvnTuyenQuang, ratio: "wide" },
  { name: "Tổng công ty Sông Đà", src: logoSongDa, ratio: "square" },
  { name: "Công ty Cổ phần Sông Đà 5", src: logoSongDa5, ratio: "square" },
  { name: "Tập đoàn Xuân Thiện", src: logoXuanThien, ratio: "medium" },
  { name: "Tập đoàn SCI", src: logoSci, ratio: "square" },
  { name: "Thăng Long Group", src: logoThangLong, ratio: "medium" },
  { name: "Công ty Cổ phần Tân Nam", src: logoTanNam, ratio: "wide" },
  { name: "Tân Việt Mỹ", src: logoTanVietMy, ratio: "wide" },
  { name: "Công ty Cổ phần Sông Đà Cao Cường (CPSC)", src: logoCpsc, ratio: "square" },
  { name: "Sân Golf Tam Đảo", src: logoTamDaoGolf, ratio: "medium" },
  { name: "Sân Golf Thanh Lanh", src: logoThanhLanhGolf, ratio: "square" },
];

function PartnerLogoGroup({ hidden = false }) {
  return (
    <div className="tc-partners-group" aria-hidden={hidden || undefined}>
      {PARTNER_LOGOS.map((partner) => (
        <div
          key={`${hidden ? "dup" : "main"}-${partner.name}`}
          className="tc-partner-logo-card"
          title={partner.name}
        >
          <img
            src={partner.src}
            alt={hidden ? "" : partner.name}
            className={`tc-partner-logo-img is-${partner.ratio}`}
            loading="lazy"
            decoding="async"
          />
        </div>
      ))}
    </div>
  );
}

/**
 * Hiển thị dải logo các đối tác lâu năm với kích thước thẻ đồng đều,
 * chạy vòng lặp liên tục từ trái sang phải.
 */
export const PartnersSection = memo(function PartnersSection({
  title = "Các đối tác lâu năm của công ty",
  variant = "section",
}) {
  const marquee = (
    <div
      className={`tc-partners-viewport ${variant === "embedded" ? "is-embedded" : ""}`}
      role="region"
      aria-label={title}
    >
      <div className="tc-partners-track">
        <PartnerLogoGroup />
        <PartnerLogoGroup hidden />
      </div>
    </div>
  );

  if (variant === "embedded") {
    return marquee;
  }

  return (
    <section className="tc-home-partners-section" id="section-doi-tac">
      <div className="tc-home-partners-container">
        <div className="tc-section-header-modern">
          <div className="tc-section-title-wrap">
            <span className="tc-title-indicator" />
            <h2 className="tc-section-title-text">{title}</h2>
          </div>
        </div>
        {marquee}
      </div>
    </section>
  );
});
