/**
 * Cấu hình Landing Page Hồng Ân Linh Mục — Phaolo Tống Doãn Thành
 * Chủ dự án có thể cập nhật trực tiếp các giá trị bên dưới.
 */
const EVENT_CONFIG = {
  // Chuỗi giờ diễn ra Thánh lễ tạ ơn (thay "...giờ..." khi có lịch chính thức)
  MASS_TIME: "...giờ...",

  // Link Google Maps chỉ đường đến Thánh đường Giáo Xứ Phát Diệm
  MAPS_URL:
    "https://www.google.com/maps/search/?api=1&query=Gi%C3%A1o+X%E1%BB%A9+Ph%C3%A1t+Di%E1%BB%87m+485+Nguy%E1%BB%85n+Ki%E1%BB%87m+%C4%90%E1%BB%A9c+Nhu%E1%BA%ADn+H%E1%BB%93+Ch%C3%AD+Minh",

  // Dán URL Google Apps Script Web App (kết thúc bằng /exec) sau khi triển khai
  GOOGLE_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbyu3sBkyB_y_m1GkiLt0xCH1MXCNuMQG0_SmzshwiDw64Qms1RoHnl1i9I-aKeQeqFgOw/exec",

  // Cấu hình nhạc nền
  MUSIC_SRC: "./assets/bg-music.mp3",
  MUSIC_TITLE: "Chính Chúa Chọn Con - Phan Đinh Tùng",
};

const WHEEL_LOCK_MS = 680;
const TOUCH_THRESHOLD_PX = 44;
const SUBMIT_DEFAULT_TEXT = "Gửi đăng ký";
const SUBMIT_LOADING_TEXT = "Đang gửi...";

let hasWishes = false;
let currentSlideIndex = 0; // 0,1,2 trong Khu vực 1; 3 là Slide 4 bên dưới
let isTransitionLocked = false;
let allWishes = [];
let currentWishesPage = 1;
let lastWishesPerPage = getWishesPerPage();
let pageFadeTimer = null;

function getWishesPerPage() {
  if (window.innerWidth <= 768) return 3;  // Mobile: 1 cột dọc
  const isPortraitTablet =
    window.innerHeight > window.innerWidth && window.innerWidth <= 1200;
  if (window.innerWidth <= 1024 || isPortraitTablet) return 4; // Tablet & iPad Pro dọc: 2×2
  return 6;                                // Desktop ngang: 3 cột × 2 hàng
}

document.addEventListener("DOMContentLoaded", () => {
  initEventInfo();
  initPriestPhotoPlaceholder();
  initNavigationControls();
  initWishesPagination();
  initWishDetailModal();
  initModalAndForm();
  initGoldenParticles();
  initBackgroundMusic();
  applySlideState(0);
  loadWishes();
});

/**
 * Kiểm tra GOOGLE_SCRIPT_URL đã được cấu hình thực tế hay chưa
 */
function hasValidScriptUrl() {
  const url = String(EVENT_CONFIG.GOOGLE_SCRIPT_URL || "").trim();
  return url !== "" && !url.includes(".../exec");
}

/**
 * Áp dụng cấu hình giờ lễ và link Google Maps từ EVENT_CONFIG
 */
function initEventInfo() {
  const massTimeEl = document.getElementById("massTime");
  const massLocationLink = document.getElementById("massLocationLink");

  if (massTimeEl) {
    massTimeEl.textContent = EVENT_CONFIG.MASS_TIME;
  }
  if (massLocationLink && EVENT_CONFIG.MAPS_URL) {
    massLocationLink.href = EVENT_CONFIG.MAPS_URL;
  }
}

/**
 * Hiển thị placeholder sạch sẽ khi chưa có file ./assets/priest-photo.jpg
 */
function initPriestPhotoPlaceholder() {
  const frame = document.getElementById("priestFrame");
  const img = document.getElementById("priestPhoto");
  if (!frame || !img) return;

  const showPlaceholder = () => frame.classList.add("is-placeholder");
  const showPhoto = () => frame.classList.remove("is-placeholder");

  img.addEventListener("error", showPlaceholder);
  img.addEventListener("load", () => {
    if (img.naturalWidth > 0) {
      showPhoto();
    } else {
      showPlaceholder();
    }
  });

  if (img.complete) {
    if (img.naturalWidth === 0) {
      showPlaceholder();
    } else {
      showPhoto();
    }
  }
}

/**
 * Chuyển trạng thái hiển thị cho Slide 1–2–3 (trong Khung bên phải) và Slide 4 (riêng bên dưới)
 */
function applySlideState(targetIndex) {
  const maxIndex = hasWishes ? 3 : 2;
  const clamped = Math.max(0, Math.min(targetIndex, maxIndex));
  currentSlideIndex = clamped;

  const pageTrack = document.getElementById("pageTrack");
  const stageSlides = [
    document.getElementById("slide-1"),
    document.getElementById("slide-2"),
    document.getElementById("slide-3"),
  ];
  const scrollCueBtn = document.getElementById("scrollCueBtn");

  // Slide 1, 2, 3 trượt trong khung bên phải
  const activeStageIndex = Math.min(clamped, 2);
  stageSlides.forEach((slide, idx) => {
    if (!slide) return;
    slide.classList.remove("is-active", "is-above", "is-below");
    if (idx < activeStageIndex) {
      slide.classList.add("is-above");
      slide.setAttribute("aria-hidden", "true");
    } else if (idx > activeStageIndex) {
      slide.classList.add("is-below");
      slide.setAttribute("aria-hidden", "true");
    } else {
      slide.classList.add("is-active");
      slide.setAttribute("aria-hidden", "false");
    }
  });

  // Trượt toàn màn hình xuống Khu vực 2 (Slide 4) nếu index === 3
  if (pageTrack) {
    pageTrack.classList.toggle("show-wishes-area", clamped === 3 && hasWishes);
  }

  // Nút mũi tên cuộn xuống ở đáy Khu vực 1: ẩn khi đã ở Slide 3 mà chưa có Slide 4
  if (scrollCueBtn) {
    scrollCueBtn.hidden = clamped === 2 && !hasWishes;
  }

  // Cập nhật chấm điều hướng bên phải
  const dots = document.querySelectorAll(".slide-dot");
  dots.forEach((dot) => {
    const dotIndex = Number(dot.dataset.slideTarget);
    const isActive = dotIndex === clamped;
    dot.classList.toggle("is-active", isActive);
    if (isActive) {
      dot.setAttribute("aria-current", "true");
    } else {
      dot.removeAttribute("aria-current");
    }
  });
}

/**
 * Điều hướng tới slide mục tiêu kèm khóa chống trượt nhanh liên tiếp
 */
function goToSlide(index, skipLock = false) {
  const maxIndex = hasWishes ? 3 : 2;
  const target = Math.max(0, Math.min(index, maxIndex));
  if (target === currentSlideIndex) return;
  if (!skipLock && isTransitionLocked) return;

  isTransitionLocked = true;
  applySlideState(target);

  setTimeout(() => {
    isTransitionLocked = false;
  }, WHEEL_LOCK_MS);
}

/**
 * Kiểm tra Popup Modal có đang mở hay không
 */
function isModalOpen() {
  const rsvpModal = document.getElementById("rsvpModal");
  const wishModal = document.getElementById("wishDetailModal");
  return (rsvpModal && !rsvpModal.hidden) || (wishModal && !wishModal.hidden);
}

/**
 * Đăng ký điều khiển cuộn chuột, vuốt cảm ứng, phím mũi tên, nút mũi tên và dots
 */
function initNavigationControls() {
  const scrollCueBtn = document.getElementById("scrollCueBtn");
  const scrollUpBtn = document.getElementById("scrollUpBtn");
  const paginationEl = document.getElementById("wishesPagination");
  const dots = document.querySelectorAll(".slide-dot");

  if (scrollCueBtn) {
    scrollCueBtn.addEventListener("click", () => {
      goToSlide(currentSlideIndex + 1, true);
    });
  }

  if (scrollUpBtn) {
    scrollUpBtn.addEventListener("click", () => {
      goToSlide(2, true);
    });
  }

  dots.forEach((dot) => {
    dot.addEventListener("click", () => {
      const target = Number(dot.dataset.slideTarget);
      goToSlide(target, true);
    });
  });

  // Tìm vùng cuộn nội bộ gần nhất (VD: khung chữ Slide 2 trên màn hình rất nhỏ)
  const findScrollableAncestor = (target) => {
    let node = target instanceof Element ? target : null;
    while (node && node !== document.body) {
      const style = window.getComputedStyle(node);
      const overflowY = style.overflowY;
      const canScroll =
        (overflowY === "auto" || overflowY === "scroll") &&
        node.scrollHeight > node.clientHeight + 2;
      if (canScroll) return node;
      node = node.parentElement;
    }
    return null;
  };

  // Cuộn chuột (Wheel)
  window.addEventListener(
    "wheel",
    (event) => {
      if (isModalOpen()) return;
      if (Math.abs(event.deltaY) < 12) return;
      if (paginationEl && paginationEl.contains(event.target)) return;

      const scrollable = findScrollableAncestor(event.target);
      if (scrollable) {
        const atTop = scrollable.scrollTop <= 1;
        const atBottom =
          scrollable.scrollTop + scrollable.clientHeight >=
          scrollable.scrollHeight - 1;
        if ((event.deltaY < 0 && !atTop) || (event.deltaY > 0 && !atBottom)) {
          return;
        }
      }

      if (event.deltaY > 0) {
        goToSlide(currentSlideIndex + 1);
      } else {
        goToSlide(currentSlideIndex - 1);
      }
    },
    { passive: true }
  );

  // Vuốt cảm ứng (Touch) trên Mobile
  let touchStartY = 0;
  let touchStartedInPagination = false;
  let touchScrollableEl = null;

  window.addEventListener(
    "touchstart",
    (event) => {
      if (isModalOpen()) return;
      if (event.touches.length !== 1) return;
      touchStartY = event.touches[0].clientY;
      touchStartedInPagination = Boolean(
        paginationEl && paginationEl.contains(event.target)
      );
      touchScrollableEl = findScrollableAncestor(event.target);
    },
    { passive: true }
  );

  window.addEventListener(
    "touchend",
    (event) => {
      if (isModalOpen() || touchStartedInPagination) return;
      if (event.changedTouches.length !== 1) return;

      const deltaY = touchStartY - event.changedTouches[0].clientY;
      if (Math.abs(deltaY) < TOUCH_THRESHOLD_PX) return;

      // Nếu đang vuốt trong vùng cuộn nội bộ và chưa tới mép trên/dưới thì không nhảy slide
      if (touchScrollableEl) {
        const atTop = touchScrollableEl.scrollTop <= 1;
        const atBottom =
          touchScrollableEl.scrollTop + touchScrollableEl.clientHeight >=
          touchScrollableEl.scrollHeight - 1;
        if ((deltaY < 0 && !atTop) || (deltaY > 0 && !atBottom)) {
          return;
        }
      }

      if (deltaY > 0) {
        goToSlide(currentSlideIndex + 1);
      } else {
        goToSlide(currentSlideIndex - 1);
      }
    },
    { passive: true }
  );

  // Phím mũi tên / PageUp / PageDown
  document.addEventListener("keydown", (event) => {
    if (isModalOpen()) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if (event.key === "ArrowDown" || event.key === "PageDown") {
      event.preventDefault();
      goToSlide(currentSlideIndex + 1, true);
    } else if (event.key === "ArrowUp" || event.key === "PageUp") {
      event.preventDefault();
      goToSlide(currentSlideIndex - 1, true);
    }
  });
}

/**
 * Mở khóa Slide 4 khi có ít nhất 1 lời chúc
 */
function unlockWishesSlide() {
  hasWishes = true;
  const slide4 = document.getElementById("slide-4");
  const slideDot4 = document.getElementById("slideDot4");
  const scrollCueBtn = document.getElementById("scrollCueBtn");

  if (slide4) {
    slide4.style.display = "flex";
  }
  if (slideDot4) {
    slideDot4.hidden = false;
  }
  if (scrollCueBtn) {
    scrollCueBtn.hidden = false;
  }
}

/**
 * Ẩn hoàn toàn Slide 4 khi chưa có lời chúc nào
 */
function lockWishesSlide() {
  hasWishes = false;
  const slide4 = document.getElementById("slide-4");
  const slideDot4 = document.getElementById("slideDot4");
  const scrollCueBtn = document.getElementById("scrollCueBtn");

  if (slide4) {
    slide4.style.display = "none";
  }
  if (slideDot4) {
    slideDot4.hidden = true;
  }
  if (currentSlideIndex === 3) {
    applySlideState(2);
  } else if (scrollCueBtn) {
    scrollCueBtn.hidden = currentSlideIndex === 2;
  }
}

/**
 * Khởi tạo Popup Modal, 2 nút pill multi-select và xử lý gửi Form
 */
function initModalAndForm() {
  const modal = document.getElementById("rsvpModal");
  const openBtn = document.getElementById("openModalBtn");
  const closeBtn = document.getElementById("closeModalBtn");
  const successCloseBtn = document.getElementById("successCloseBtn");
  const form = document.getElementById("rsvpForm");
  const modalSuccess = document.getElementById("modalSuccess");
  const submitBtn = document.getElementById("submitBtn");
  const formFeedback = document.getElementById("formFeedback");

  const tenThanhInput = document.getElementById("tenThanh");
  const hoTenInput = document.getElementById("hoTen");
  const hoTenError = document.getElementById("hoTenError");
  const giaoXuInput = document.getElementById("giaoXu");
  const soLuongInput = document.getElementById("soLuong");
  const loiChucInput = document.getElementById("loiChuc");
  const loiChucCounter = document.getElementById("loiChucCounter");
  const pillThanhLe = document.getElementById("pillThanhLe");
  const pillTiecMung = document.getElementById("pillTiecMung");

  if (!modal || !openBtn || !form) return;

  const updateCharCounter = () => {
    if (!loiChucCounter || !loiChucInput) return;
    loiChucCounter.textContent = `${loiChucInput.value.length} / 500`;
  };

  if (loiChucInput) {
    loiChucInput.addEventListener("input", updateCharCounter);
  }

  const attendanceState = {
    thanhLe: false,
    tiecMung: false,
  };

  let lastFocusedEl = null;

  const setPillState = (btn, active) => {
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  };

  const togglePill = (key, btn) => {
    attendanceState[key] = !attendanceState[key];
    setPillState(btn, attendanceState[key]);
  };

  pillThanhLe.addEventListener("click", () => togglePill("thanhLe", pillThanhLe));
  pillTiecMung.addEventListener("click", () => togglePill("tiecMung", pillTiecMung));

  const clearFeedback = () => {
    formFeedback.textContent = "";
    formFeedback.hidden = true;
    hoTenError.textContent = "";
    hoTenInput.classList.remove("is-invalid");
  };

  const resetFormState = () => {
    form.reset();
    soLuongInput.value = "1";
    updateCharCounter();
    attendanceState.thanhLe = false;
    attendanceState.tiecMung = false;
    setPillState(pillThanhLe, false);
    setPillState(pillTiecMung, false);
    clearFeedback();
    submitBtn.disabled = false;
    submitBtn.textContent = SUBMIT_DEFAULT_TEXT;
    form.hidden = false;
    modalSuccess.hidden = true;
  };

  const openModal = () => {
    lastFocusedEl = document.activeElement;
    resetFormState();
    modal.hidden = false;
    setTimeout(() => tenThanhInput.focus(), 50);
  };

  const closeModal = () => {
    modal.hidden = true;
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  };

  openBtn.addEventListener("click", openModal);
  closeBtn.addEventListener("click", closeModal);
  successCloseBtn.addEventListener("click", closeModal);

  // Đóng khi bấm nền mờ bên ngoài
  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      closeModal();
    }
  });

  // Đóng khi bấm phím ESC
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) {
      closeModal();
    }
  });

  hoTenInput.addEventListener("input", () => {
    if (hoTenInput.value.trim()) {
      hoTenError.textContent = "";
      hoTenInput.classList.remove("is-invalid");
    }
  });

  soLuongInput.addEventListener("change", () => {
    const parsed = parseInt(soLuongInput.value, 10);
    soLuongInput.value = Number.isNaN(parsed) || parsed < 1 ? "1" : String(parsed);
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearFeedback();

    const hoTen = hoTenInput.value.trim();
    if (!hoTen) {
      hoTenError.textContent = "Vui lòng nhập Họ & tên.";
      hoTenInput.classList.add("is-invalid");
      hoTenInput.focus();
      return;
    }

    const parsedQty = parseInt(soLuongInput.value, 10);
    const soLuong = Number.isNaN(parsedQty) || parsedQty < 1 ? 1 : parsedQty;

    const payload = {
      tenThanh: tenThanhInput.value.trim(),
      hoTen,
      giaoXu: giaoXuInput.value.trim(),
      thamDuThanhLe: attendanceState.thanhLe ? "Có" : "Không",
      thamDuTiecMung: attendanceState.tiecMung ? "Có" : "Không",
      soLuongThamDu: soLuong,
      loiChuc: loiChucInput.value.trim(),
    };

    if (!hasValidScriptUrl()) {
      formFeedback.textContent =
        "Chưa cấu hình GOOGLE_SCRIPT_URL trong file app.js. Vui lòng xem hướng dẫn trong README.md.";
      formFeedback.hidden = false;
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = SUBMIT_LOADING_TEXT;

    try {
      // Dùng text/plain để tránh CORS preflight với Google Apps Script Web App
      const response = await fetch(EVENT_CONFIG.GOOGLE_SCRIPT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const result = await response.json();
      if (result.status !== "success") {
        throw new Error(result.message || "Không thể ghi nhận dữ liệu.");
      }

      // Nếu khách có nhập lời chúc, thêm ngay lên đầu, nhảy về Trang 1 và mở khóa Slide 4
      if (payload.loiChuc) {
        allWishes.unshift({
          tenThanh: payload.tenThanh,
          hoTen: payload.hoTen,
          loiChuc: payload.loiChuc,
        });
        currentWishesPage = 1;
        unlockWishesSlide();
        renderWishesPage({ animate: false, highlightFirst: true });
      }

      form.hidden = true;
      modalSuccess.hidden = false;
      successCloseBtn.focus();
    } catch (error) {
      formFeedback.textContent =
        "Có lỗi xảy ra khi gửi thông tin. Vui lòng thử lại sau.";
      formFeedback.hidden = false;
      submitBtn.disabled = false;
      submitBtn.textContent = SUBMIT_DEFAULT_TEXT;
    }
  });
}

/**
 * Khởi tạo thanh điều hướng phân trang Slide 4 (‹ Trước | 1 / N | Sau ›)
 */
function initWishesPagination() {
  const prevBtn = document.getElementById("wishesPrevBtn");
  const nextBtn = document.getElementById("wishesNextBtn");

  if (prevBtn) {
    prevBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      if (currentWishesPage > 1) {
        currentWishesPage -= 1;
        renderWishesPage({ animate: true });
      }
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      const totalPages = getTotalWishesPages();
      if (currentWishesPage < totalPages) {
        currentWishesPage += 1;
        renderWishesPage({ animate: true });
      }
    });
  }

  // Tự động đổi 12 / 6 / 3 lời chúc/trang và kiểm tra lại thẻ bị cắt chữ khi resize
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const nextPerPage = getWishesPerPage();
      if (nextPerPage !== lastWishesPerPage) {
        lastWishesPerPage = nextPerPage;
        if (allWishes.length > 0) {
          const totalPages = getTotalWishesPages();
          if (currentWishesPage > totalPages) {
            currentWishesPage = totalPages;
          }
          renderWishesPage({ animate: false });
        }
      } else if (allWishes.length > 0) {
        refreshExpandableWishes();
      }
    }, 120);
  });
}

let lastWishTriggerEl = null;

/**
 * Khởi tạo Popup đọc trọn vẹn lời chúc dài (#wishDetailModal)
 */
function initWishDetailModal() {
  const modal = document.getElementById("wishDetailModal");
  const closeBtn = document.getElementById("closeWishDetailBtn");
  if (!modal || !closeBtn) return;

  const closeWishDetail = () => {
    modal.hidden = true;
    if (lastWishTriggerEl && typeof lastWishTriggerEl.focus === "function") {
      lastWishTriggerEl.focus();
      lastWishTriggerEl = null;
    }
  };

  closeBtn.addEventListener("click", closeWishDetail);

  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      closeWishDetail();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) {
      closeWishDetail();
    }
  });
}

/**
 * Mở Popup đọc trọn vẹn lời chúc (render an toàn 100% bằng textContent)
 */
function openWishDetail(wish, triggerEl) {
  const modal = document.getElementById("wishDetailModal");
  const messageEl = document.getElementById("wishDetailMessage");
  const authorEl = document.getElementById("wishDetailAuthor");
  const closeBtn = document.getElementById("closeWishDetailBtn");
  if (!modal || !messageEl || !authorEl) return;

  lastWishTriggerEl = triggerEl || document.activeElement;

  const tenThanh = typeof wish.tenThanh === "string" ? wish.tenThanh.trim() : "";
  const hoTen = typeof wish.hoTen === "string" ? wish.hoTen.trim() : "";

  messageEl.textContent = `“${String(wish.loiChuc).trim()}”`;
  authorEl.textContent = tenThanh ? `${tenThanh} ${hoTen}` : hoTen;

  const bodyEl = modal.querySelector(".wish-detail-body");
  if (bodyEl) bodyEl.scrollTop = 0;

  modal.hidden = false;
  if (closeBtn) {
    setTimeout(() => closeBtn.focus(), 30);
  }
}

/**
 * Kiểm tra thẻ nào bị cắt chữ (> 3 dòng) để chỉ bật bấm xem thêm trên thẻ đó
 */
function refreshExpandableWishes() {
  const cards = document.querySelectorAll("#wishesGrid .wish-card");
  cards.forEach((card) => {
    const messageEl = card.querySelector(".wish-message");
    if (!messageEl) return;

    const isTruncated = messageEl.scrollHeight > messageEl.clientHeight + 1;
    card.classList.toggle("is-expandable", isTruncated);

    if (isTruncated) {
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
    } else {
      card.removeAttribute("role");
      card.removeAttribute("tabindex");
    }
  });
}

function getTotalWishesPages() {
  const perPage = getWishesPerPage();
  return Math.max(1, Math.ceil(allWishes.length / perPage));
}

/**
 * Tải danh sách lời chúc công khai từ Google Apps Script (GET).
 * Nếu danh sách rỗng hoặc lỗi, ẩn hoàn toàn Slide 4.
 */
async function loadWishes() {
  if (!hasValidScriptUrl()) {
    allWishes = [];
    lockWishesSlide();
    return;
  }

  try {
    const response = await fetch(EVENT_CONFIG.GOOGLE_SCRIPT_URL, {
      method: "GET",
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const wishes = Array.isArray(data)
      ? data
      : Array.isArray(data.wishes)
      ? data.wishes
      : [];

    allWishes = wishes.filter(
      (item) => item && typeof item.loiChuc === "string" && item.loiChuc.trim() !== ""
    );

    if (allWishes.length === 0) {
      lockWishesSlide();
      return;
    }

    currentWishesPage = 1;
    unlockWishesSlide();
    renderWishesPage({ animate: false });
  } catch (error) {
    allWishes = [];
    lockWishesSlide();
  }
}

/**
 * Hiển thị các thẻ lời chúc của trang hiện tại (an toàn XSS bằng textContent)
 */
function renderWishesPage({ animate = false, highlightFirst = false } = {}) {
  const gridEl = document.getElementById("wishesGrid");
  const paginationEl = document.getElementById("wishesPagination");
  const indicatorEl = document.getElementById("wishesPageIndicator");
  const prevBtn = document.getElementById("wishesPrevBtn");
  const nextBtn = document.getElementById("wishesNextBtn");
  if (!gridEl) return;

  const perPage = getWishesPerPage();
  const totalPages = getTotalWishesPages();
  currentWishesPage = Math.max(1, Math.min(currentWishesPage, totalPages));

  const start = (currentWishesPage - 1) * perPage;
  const pageItems = allWishes.slice(start, start + perPage);

  const updateDom = () => {
    const fragment = document.createDocumentFragment();
    pageItems.forEach((wish, idx) => {
      const isNew = highlightFirst && currentWishesPage === 1 && idx === 0;
      fragment.appendChild(createWishCardElement(wish, isNew));
    });
    gridEl.replaceChildren(fragment);

    if (paginationEl) {
      paginationEl.hidden = allWishes.length <= perPage;
    }
    if (indicatorEl) {
      indicatorEl.textContent = `${currentWishesPage} / ${totalPages}`;
    }
    if (prevBtn) {
      prevBtn.disabled = currentWishesPage <= 1;
    }
    if (nextBtn) {
      nextBtn.disabled = currentWishesPage >= totalPages;
    }

    // Đo sau khi layout hoàn tất để phát hiện chính xác thẻ bị cắt chữ (> 3 dòng)
    requestAnimationFrame(() => {
      refreshExpandableWishes();
    });
  };

  if (pageFadeTimer) {
    clearTimeout(pageFadeTimer);
    pageFadeTimer = null;
  }

  if (animate) {
    gridEl.classList.add("is-fading");
    pageFadeTimer = setTimeout(() => {
      updateDom();
      requestAnimationFrame(() => {
        gridEl.classList.remove("is-fading");
      });
      pageFadeTimer = null;
    }, 180);
  } else {
    gridEl.classList.remove("is-fading");
    updateDom();
  }
}

/**
 * Tạo phần tử HTML cho mỗi thẻ lời chúc (an toàn chống XSS bằng textContent)
 */
function createWishCardElement(wish, isNew) {
  const article = document.createElement("article");
  article.className = isNew ? "wish-card wish-card--new" : "wish-card";

  const messageEl = document.createElement("p");
  messageEl.className = "wish-message";
  messageEl.textContent = `“${String(wish.loiChuc).trim()}”`;

  const footerEl = document.createElement("div");
  footerEl.className = "wish-card-footer";

  const expandHintEl = document.createElement("span");
  expandHintEl.className = "wish-expand-hint";
  expandHintEl.textContent = "Xem thêm";
  expandHintEl.setAttribute("aria-hidden", "true");

  const authorEl = document.createElement("p");
  authorEl.className = "wish-author";
  const tenThanh = typeof wish.tenThanh === "string" ? wish.tenThanh.trim() : "";
  const hoTen = typeof wish.hoTen === "string" ? wish.hoTen.trim() : "";
  authorEl.textContent = tenThanh ? `${tenThanh} ${hoTen}` : hoTen;

  footerEl.appendChild(expandHintEl);
  footerEl.appendChild(authorEl);

  article.appendChild(messageEl);
  article.appendChild(footerEl);

  article.addEventListener("click", () => {
    if (article.classList.contains("is-expandable")) {
      openWishDetail(wish, article);
    }
  });

  article.addEventListener("keydown", (event) => {
    if (!article.classList.contains("is-expandable")) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openWishDetail(wish, article);
    }
  });

  return article;
}

/**
 * Hiệu ứng hạt ánh sáng vàng rơi lấp lánh (Golden Light Particles) bằng HTML5 Canvas
 * Đặt bên trong #slide-4: Desktop (> 768px): 28 hạt | Mobile (<= 768px): 14 hạt
 * Tự tạm dừng khi tab bị ẩn và tôn trọng prefers-reduced-motion
 */
function initGoldenParticles() {
  const canvas = document.getElementById("goldenParticles");
  if (!canvas || !canvas.getContext) return;

  const prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReducedMotion) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let particles = [];
  let rafId = null;
  let lastTimestamp = 0;

  const getTargetCount = () => (window.innerWidth <= 768 ? 14 : 28);

  const randomBetween = (min, max) => min + Math.random() * (max - min);

  const createParticle = (spawnAtTop) => {
    const coreRadius = randomBetween(1.5, 5);
    return {
      x: randomBetween(0, width),
      y: spawnAtTop ? randomBetween(-60, -10) : randomBetween(0, height),
      baseX: 0,
      coreRadius,
      glowRadius: coreRadius * randomBetween(2.6, 4.0),
      speedY: randomBetween(12, 32),          // px / giây (rơi chậm trang trọng)
      swayAmp: randomBetween(10, 28),         // biên độ lắc ngang nhẹ
      swaySpeed: randomBetween(0.45, 1.05),   // rad / giây
      swayPhase: randomBetween(0, Math.PI * 2),
      baseAlpha: randomBetween(0.35, 0.85),
      twinkleSpeed: randomBetween(0.5, 1.25),
      twinklePhase: randomBetween(0, Math.PI * 2),
    };
  };

  const syncParticleCount = () => {
    const target = getTargetCount();
    while (particles.length < target) {
      const p = createParticle(false);
      p.baseX = p.x;
      particles.push(p);
    }
    if (particles.length > target) {
      particles.length = target;
    }
  };

  const resizeCanvas = () => {
    const prevWidth = width || window.innerWidth;
    const prevHeight = height || window.innerHeight;

    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (particles.length > 0 && prevWidth > 0 && prevHeight > 0) {
      const scaleX = width / prevWidth;
      const scaleY = height / prevHeight;
      particles.forEach((p) => {
        p.baseX *= scaleX;
        p.y *= scaleY;
      });
    }

    syncParticleCount();
  };

  const drawFrame = (timestamp) => {
    if (document.visibilityState === "hidden") {
      rafId = null;
      return;
    }

    const dt = lastTimestamp ? Math.min((timestamp - lastTimestamp) / 1000, 0.05) : 0.016;
    lastTimestamp = timestamp;
    const timeSec = timestamp * 0.001;

    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.y += p.speedY * dt;

      if (p.y - p.glowRadius > height) {
        const respawn = createParticle(true);
        respawn.baseX = respawn.x;
        particles[i] = respawn;
        continue;
      }

      const drawX = p.baseX + Math.sin(timeSec * p.swaySpeed + p.swayPhase) * p.swayAmp;
      const twinkle = 0.55 + 0.45 * Math.sin(timeSec * p.twinkleSpeed + p.twinklePhase);
      const alpha = p.baseAlpha * twinkle;

      const grad = ctx.createRadialGradient(
        drawX,
        p.y,
        0,
        drawX,
        p.y,
        p.glowRadius
      );
      grad.addColorStop(0, "rgba(255, 248, 220, 0.9)");
      grad.addColorStop(0.32, "rgba(218, 165, 32, 0.45)");
      grad.addColorStop(1, "rgba(218, 165, 32, 0)");

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(drawX, p.y, p.glowRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    rafId = requestAnimationFrame(drawFrame);
  };

  const startLoop = () => {
    if (rafId !== null || document.visibilityState === "hidden") return;
    lastTimestamp = 0;
    rafId = requestAnimationFrame(drawFrame);
  };

  const stopLoop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  resizeCanvas();
  startLoop();

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeCanvas, 120);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      stopLoop();
    } else {
      startLoop();
    }
  });
}

/**
 * Trình phát nhạc nền kèm hoạt ảnh đĩa xoay & xử lý chặn Autoplay
 */
function initBackgroundMusic() {
  const audio = document.getElementById("bgMusic");
  const toggleBtn = document.getElementById("musicToggleBtn");
  const titleEl = document.getElementById("musicTitle");
  if (!audio || !toggleBtn) return;

  const src = String(EVENT_CONFIG.MUSIC_SRC || "").trim();
  if (!src) {
    toggleBtn.hidden = true;
    return;
  }

  const titleText = String(EVENT_CONFIG.MUSIC_TITLE || "").trim();
  if (titleEl) {
    titleEl.textContent = titleText;
  }
  toggleBtn.title = titleText || "Nhạc nền";

  audio.src = src;
  audio.volume = 0.45;
  toggleBtn.hidden = false;

  let userManuallyPaused = false;
  let audioUnavailable = false;
  let gestureListenersAttached = false;

  const setPlayingUI = (playing) => {
    toggleBtn.classList.toggle("is-playing", playing);
    toggleBtn.setAttribute("aria-pressed", String(playing));
    toggleBtn.setAttribute("aria-label", playing ? "Tạm dừng nhạc nền" : "Phát nhạc nền");
  };

  const removeGestureListeners = () => {
    if (!gestureListenersAttached) return;
    gestureListenersAttached = false;
    document.removeEventListener("pointerdown", handleFirstGesture, true);
    document.removeEventListener("click", handleFirstGesture, true);
    document.removeEventListener("touchstart", handleFirstGesture, true);
  };

  const tryPlay = () => {
    if (audioUnavailable || userManuallyPaused) return;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          setPlayingUI(true);
          removeGestureListeners();
        })
        .catch(() => {
          setPlayingUI(false);
          attachGestureListeners();
        });
    }
  };

  const handleFirstGesture = (event) => {
    if (toggleBtn.contains(event.target)) return;
    if (userManuallyPaused || audioUnavailable) {
      removeGestureListeners();
      return;
    }
    tryPlay();
  };

  const attachGestureListeners = () => {
    if (gestureListenersAttached || userManuallyPaused || audioUnavailable) return;
    gestureListenersAttached = true;
    document.addEventListener("pointerdown", handleFirstGesture, { passive: true, capture: true });
    document.addEventListener("click", handleFirstGesture, { passive: true, capture: true });
    document.addEventListener("touchstart", handleFirstGesture, { passive: true, capture: true });
  };

  // Tự động ẩn nút nhạc gọn gàng nếu file lỗi hoặc không tồn tại
  audio.addEventListener("error", () => {
    audioUnavailable = true;
    toggleBtn.hidden = true;
    setPlayingUI(false);
    removeGestureListeners();
  });

  audio.addEventListener("play", () => setPlayingUI(true));
  audio.addEventListener("pause", () => setPlayingUI(false));

  // Bấm nút để Phát / Tạm dừng (không làm nhảy slide)
  toggleBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (audioUnavailable) return;

    if (audio.paused) {
      userManuallyPaused = false;
      tryPlay();
    } else {
      userManuallyPaused = true;
      audio.pause();
      removeGestureListeners();
    }
  });

  // Thử tự động phát ngay khi mở trang
  tryPlay();
}
