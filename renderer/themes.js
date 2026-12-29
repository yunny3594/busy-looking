// Camouflage Theme Definitions & Realistic Office Document Templates
(function () {
  const THEMES = {
    vscode: {
      id: 'vscode',
      label: 'VS Code',
      shortLabel: 'TypeScript',
      windowTitleBoss: 'auth.service.ts - dev-workspace - Visual Studio Code',
      windowTitleMs: 'matrix.spec.ts - dev-workspace - Visual Studio Code',
      windowTitleWeb: 'api-reference.md - dev-workspace - Visual Studio Code',
      bossPlaceholder: 'auth.service.ts — dev-workspace',
      searchPlaceholder: 'dev-workspace — Search or enter URL...',
      menus: ['File', 'Edit', 'Selection', 'View', 'Go', 'Run', 'Terminal', 'Help'],
      tabMs: 'matrix.spec.ts',
      tabWeb: 'api-reference.md',
      tabBook: 'ko-KR.json',
      tabHelp: 'README.md',
      msHeaderPrefix: `<span class="tok-kw">describe</span>(<span class="tok-str">'MatrixValidator'</span>, () =&gt; {`,
      msFooterPrefix: `}); <span class="tok-comment">// L-Click: eval | R-Click: mark(#) | Click num: chord | R: rerun</span>`,
      mineText: 'ERR',
      flagText: '#',
      defaultFilter: 'dim',
      hideTerminalByDefault: false,
      hideSidebarByDefault: false,
      logoSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M17.5 2L7.5 11.2L3.5 8.1L2 9.2L5.7 12L2 14.8L3.5 15.9L7.5 12.8L17.5 22L22 19.8V4.2L17.5 2ZM17.5 17.5L10.5 12L17.5 6.5V17.5Z" fill="#0098ff"/></svg>`,
    },
    excel: {
      id: 'excel',
      label: 'Excel',
      shortLabel: '보기: 표준',
      windowTitleBoss: '2026_Q4_실적집계표.xlsx - Excel',
      windowTitleMs: '2026_Q4_데이터검증.xlsx - Excel',
      windowTitleWeb: '2026_Q4_참고자료.xlsx - Excel',
      bossPlaceholder: '=SUM(C4:C11)/C12',
      searchPlaceholder: 'fx  수식 또는 URL / 검색어 입력...',
      menus: ['파일', '홈', '삽입', '페이지 레이아웃', '수식', '데이터', '검토', '보기'],
      tabMs: '데이터검증',
      tabWeb: '참고자료',
      tabBook: '검토내역',
      tabHelp: '사용안내',
      msHeaderPrefix: `<span class="xl-fx-badge">fx</span> <span class="xl-fx-text">=MATRIX.CHECK(B2:J10, "strict")</span>`,
      msFooterPrefix: `<span class="xl-hint">좌클릭: 셀 확인 | 우클릭: 검토표시(*) | 숫자 클릭: 주변 펼치기 | R: 초기화</span>`,
      mineText: '#REF!',
      flagText: '*',
      defaultFilter: 'text',
      hideTerminalByDefault: true,
      hideSidebarByDefault: true,
      logoSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><rect x="2" y="2" width="20" height="20" rx="2" fill="#185c37"/><path d="M8 7L16 17M16 7L8 17" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    },
    notepad: {
      id: 'notepad',
      label: '메모장',
      shortLabel: 'Windows (CRLF)',
      windowTitleBoss: '회의록_정리.txt - Windows 메모장',
      windowTitleMs: '메모_임시.txt - Windows 메모장',
      windowTitleWeb: '참고메모.txt - Windows 메모장',
      bossPlaceholder: '회의록_정리.txt',
      searchPlaceholder: '검색 또는 주소 입력...',
      menus: ['파일', '편집', '서식', '보기', '이동', '실행', '창', '도움말'],
      tabMs: '임시메모.txt',
      tabWeb: '참고자료.txt',
      tabBook: '문서.txt',
      tabHelp: '안내.txt',
      msHeaderPrefix: `<span>[임시 수치 점검표]</span>`,
      msFooterPrefix: `<span>좌클릭: 열기 | 우클릭: 표시(*) | 숫자 클릭: 자동열기 | R: 다시시작</span>`,
      mineText: 'X',
      flagText: '*',
      defaultFilter: 'text',
      hideTerminalByDefault: true,
      hideSidebarByDefault: true,
      logoSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><rect x="4" y="3" width="16" height="18" rx="1.5" fill="#ffffff" stroke="#5b8db8" stroke-width="1.5"/><rect x="4" y="3" width="16" height="5" fill="#2b88d8"/><line x1="7" y1="12" x2="17" y2="12" stroke="#7a9bb5" stroke-width="1.4"/><line x1="7" y1="16" x2="15" y2="16" stroke="#7a9bb5" stroke-width="1.4"/></svg>`,
    },
    hwp: {
      id: 'hwp',
      label: '한글 (HWP)',
      shortLabel: '편집: 삽입',
      windowTitleBoss: '2026년도_업무추진계획(안).hwpx - 한글',
      windowTitleMs: '2026년도_산출내역(붙임).hwpx - 한글',
      windowTitleWeb: '2026년도_관련자료.hwpx - 한글',
      bossPlaceholder: '2026년도_업무추진계획(안).hwpx',
      searchPlaceholder: '문서 검색 또는 URL 입력...',
      menus: ['파일', '편집', '보기', '입력', '서식', '쪽', '보안', '도구'],
      tabMs: '붙임1_산출표.hwpx',
      tabWeb: '참고문서.hwpx',
      tabBook: '붙임2_본문.hwpx',
      tabHelp: '안내서.hwpx',
      msHeaderPrefix: `<strong>[붙임 1] 세부 항목 검증 내역표</strong>`,
      msFooterPrefix: `<span>※ 좌클릭: 확인 / 우클릭: 보류(※) / 숫자 클릭: 일괄확인 / R: 초기화</span>`,
      mineText: '오류',
      flagText: '※',
      defaultFilter: 'text',
      hideTerminalByDefault: true,
      hideSidebarByDefault: false,
      logoSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><rect x="2" y="2" width="20" height="20" rx="3" fill="#ffffff" fill-opacity="0.18"/><text x="12" y="17" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="700" font-family="Malgun Gothic, sans-serif">ㅎ</text></svg>`,
    },
    ai: {
      id: 'ai',
      label: 'AI 프롬프트',
      shortLabel: 'Model: 4o',
      windowTitleBoss: '2026 Q4 KPI 보고서 초안 - AI Assistant',
      windowTitleMs: '데이터 시뮬레이션 분석 - AI Assistant',
      windowTitleWeb: '웹 리서치 요약 - AI Assistant',
      windowTitleBook: '기획안 문구 정리 - AI Assistant',
      bossPlaceholder: 'AI Assistant 4o — 업무 보고서 분석 중...',
      searchPlaceholder: 'AI에게 질문하거나 URL 입력...',
      menus: ['새 채팅', '기록', '모델', '보기', '웹검색', '실행', '도구', '도움말'],
      tabMs: '데이터 분석',
      tabWeb: '웹 리서치',
      tabBook: '새 대화',
      tabHelp: '사용안내',
      msHeaderPrefix: `<span class="tok-kw">Model</span>: <span class="tok-str">Data-Grid-4o</span>`,
      msFooterPrefix: `<span class="tok-comment">// 좌클릭: 분석 | 우클릭: 마킹(#) | 숫자 클릭: 자동확장 | R: 초기화</span>`,
      mineText: 'ERR',
      flagText: '#',
      defaultFilter: 'dim',
      hideTerminalByDefault: true,
      hideSidebarByDefault: true,
      logoSvg: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" fill="#10a37f"/><path d="M12 6.5L13.5 10.5L17.5 12L13.5 13.5L12 17.5L10.5 13.5L6.5 12L10.5 10.5L12 6.5Z" fill="#ffffff"/></svg>`,
    },
  };

  let excelSelectedPos = { r: 1, c: 2 }; // 0-indexed row, col inside xl-table tbody

  function selectExcelBossCell(container, r, c) {
    const tbody = container.querySelector('.xl-table tbody');
    if (!tbody) return;
    const rows = tbody.querySelectorAll('tr');
    if (!rows.length) return;
    const nr = Math.max(0, Math.min(rows.length - 1, r));
    const tds = rows[nr].querySelectorAll('td:not(.xl-row-num)');
    if (!tds.length) return;
    const nc = Math.max(0, Math.min(tds.length - 1, c));

    tbody.querySelectorAll('td.xl-cell-selected').forEach((el) => el.classList.remove('xl-cell-selected'));
    const target = tds[nc];
    target.classList.add('xl-cell-selected');
    excelSelectedPos = { r: nr, c: nc };

    const refEl = document.getElementById('xl-cell-ref');
    const fxEl = document.getElementById('excel-fx-input');
    if (refEl && target.dataset.ref) refEl.textContent = target.dataset.ref;
    if (fxEl && document.activeElement !== fxEl) {
      fxEl.value = target.dataset.formula || target.textContent || '';
    }
  }

  function moveExcelBossSelection(container, dr, dc) {
    selectExcelBossCell(container, excelSelectedPos.r + dr, excelSelectedPos.c + dc);
  }

  function renderExcelCamouflage(container) {
    const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    const rows = [
      ['구분(부서명)', '목표액(백만)', '실적(백만)', '달성률', '전년동기', '증감률', '비고'],
      ['전략기획팀', '420', '448', '106.7%', '395', '+13.4%', '정상 집행'],
      ['영업1본부', '1,850', '1,912', '103.4%', '1,720', '+11.2%', '목표 초과'],
      ['영업2본부', '1,620', '1,584', '97.8%', '1,510', '+4.9%', '12월 정산 예정'],
      ['마케팅그룹', '680', '705', '103.7%', '640', '+10.2%', '캠페인 완료'],
      ['플랫폼개발팀', '540', '532', '98.5%', '490', '+8.6%', '인프라 증설 반영'],
      ['데이터분석팀', '310', '326', '105.2%', '275', '+18.5%', '신규 과제 수주'],
      ['고객지원센터', '290', '294', '101.4%', '282', '+4.3%', 'SLA 99.4% 달성'],
      ['경영지원실', '240', '238', '99.2%', '235', '+1.3%', '예산 절감'],
      ['합계 / 평균', '5,950', '6,039', '101.5%', '5,547', '+8.9%', '최종 검토 완료'],
      ['', '', '', '', '', '', ''],
      ['[월별 추이]', '10월', '11월', '12월(예상)', '4분기 계', '연간 누계', '진척도'],
      ['매출액(백만)', '1,940', '2,015', '2,084', '6,039', '23,410', '101.8%'],
      ['영업비용', '1,412', '1,448', '1,490', '4,350', '17,120', '98.4%'],
      ['영업이익', '528', '567', '594', '1,689', '6,290', '112.3%'],
      ['이익률(%)', '27.2%', '28.1%', '28.5%', '28.0%', '26.9%', '+1.1%p'],
      ['', '', '', '', '', '', ''],
      ['작성일', '2026-12-16', '검토자', '김민수 팀장', '승인상태', '결재대기', 'v2.4'],
    ];

    function getFormula(rIdx, cIdx, val) {
      const rowNum = rIdx + 1;
      if (rIdx >= 1 && rIdx <= 8 && cIdx === 3) return `=ROUND(C${rowNum}/B${rowNum}*100,1)&"%"`;
      if (rIdx >= 1 && rIdx <= 8 && cIdx === 5) return `=TEXT((C${rowNum}-E${rowNum})/E${rowNum},"+0.0%;-0.0%")`;
      if (rIdx === 9 && (cIdx === 1 || cIdx === 2 || cIdx === 4)) return `=SUM(${cols[cIdx]}2:${cols[cIdx]}9)`;
      if (rIdx === 9 && cIdx === 3) return '=C10/B10';
      if (rIdx === 9 && cIdx === 5) return '=(C10-E10)/E10';
      if ((rIdx === 12 || rIdx === 13) && cIdx === 4) return `=SUM(B${rowNum}:D${rowNum})`;
      if (rIdx === 14 && cIdx >= 1 && cIdx <= 5) return `=${cols[cIdx]}13-${cols[cIdx]}14`;
      if (rIdx === 15 && cIdx >= 1 && cIdx <= 5) return `=${cols[cIdx]}15/${cols[cIdx]}13`;
      return val;
    }

    let html = `<div class="xl-sheet-wrap"><table class="xl-table"><thead><tr><th class="xl-corner"></th>`;
    cols.forEach((c) => {
      html += `<th>${c}</th>`;
    });
    html += `</tr></thead><tbody>`;

    rows.forEach((r, idx) => {
      const isHeader = idx === 0 || idx === 11;
      const isTotal = idx === 9 || idx === 14;
      const rowCls = isHeader ? 'xl-row-head' : isTotal ? 'xl-row-total' : '';
      html += `<tr class="${rowCls}"><td class="xl-row-num">${idx + 1}</td>`;
      r.forEach((val, ci) => {
        const numCls = ci >= 1 && ci <= 5 && !isHeader ? 'xl-num' : '';
        const ref = `${cols[ci]}${idx + 1}`;
        const formula = getFormula(idx, ci, val).replace(/"/g, '&quot;');
        html += `<td class="${numCls}" data-r="${idx}" data-c="${ci}" data-ref="${ref}" data-formula="${formula}">${val}</td>`;
      });
      html += `</tr>`;
    });

    for (let extra = rows.length; extra < 26; extra++) {
      html += `<tr><td class="xl-row-num">${extra + 1}</td>`;
      cols.forEach((colCh, ci) => {
        html += `<td data-r="${extra}" data-c="${ci}" data-ref="${colCh}${extra + 1}" data-formula=""></td>`;
      });
      html += `</tr>`;
    }
    html += `</tbody></table></div>`;
    container.innerHTML = html;

    // Live Excel cell selection on click
    const table = container.querySelector('.xl-table');
    if (table) {
      table.addEventListener('click', (e) => {
        const td = e.target.closest('td[data-ref]');
        if (!td) return;
        selectExcelBossCell(container, Number(td.dataset.r), Number(td.dataset.c));
      });
      selectExcelBossCell(container, excelSelectedPos.r, excelSelectedPos.c);
    }
  }

  function renderNotepadCamouflage(container) {
    container.innerHTML = `<div class="np-doc" contenteditable="true" spellcheck="false">[2026년 12월 3주차 주간 업무 회의록]
일시: 2026.12.16 (수) 10:00 ~ 11:00
참석: 운영팀, 기획팀, 지원파트

1. 주요 공유 사항
- 4분기 실적 집계 1차 마감 완료 (목표 대비 101.5% 달성 예상)
- 연말 정산 및 차년도 예산안 최종 검토본 금요일 오전 중 배포 예정
- 외주 협력사 정기 점검 일정 확정: 12/22(화) 14:00 대회의실

2. 부서별 액션 아이템
[ ] 연간 보고서 초안 교정 및 수치 교차 검증 (담당: 박선호, ~12/18)
[ ] 협력사 보안 점검 체크리스트 회신 취합 (~12/19)
[ ] 2027년 1분기 워크숍 장소 후보지 3곳 견적 비교 (~12/21)
[x] 사내 공지사항 초안 공유 및 결재 상신 완료

3. 기타 논의 사항
- 연말 휴가 일정 캘린더 사전 등록 요청
- 시스템 정기 백업 점검(토요일 02:00~04:00) 관련 고객 안내 문구 확인
- 차주 주간 회의는 목요일 10:30으로 일정 조정 예정
</div>`;
  }

  function renderHwpCamouflage(container) {
    container.innerHTML = `<div class="hwp-canvas">
      <div class="hwp-page">
        <div class="hwp-doc-header">
          <div class="hwp-org">대외비 / 내부 검토용</div>
          <h1 class="hwp-title">2026년도 4분기 업무 추진 실적 및 향후 계획(안)</h1>
          <div class="hwp-meta">작성부서: 기획운영팀 &nbsp;|&nbsp; 작성일자: 2026. 12. 16.</div>
        </div>

        <div class="hwp-section">
          <h2>1. 추진 배경 및 목적</h2>
          <p>◦ 당해 연도 주요 핵심 과제의 4분기 추진 현황을 종합 점검하고, 미흡 사항에 대한 보완 대책을 마련하여 차년도 사업 계획에 반영하고자 함.</p>
          <p>◦ 부서 간 협업 프로세스 표준화 및 예산 집행 효율성 제고를 통해 조직 운영의 안정성을 확보함.</p>
        </div>

        <div class="hwp-section">
          <h2>2. 세부 과제별 추진 실적</h2>
          <table class="hwp-table">
            <thead>
              <tr>
                <th style="width:12%">구분</th>
                <th style="width:36%">추진 과제명</th>
                <th style="width:18%">담당 부서</th>
                <th style="width:16%">진척률</th>
                <th style="width:18%">비고</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="center">과제 1</td>
                <td>전사 업무 프로세스 디지털 전환 고도화</td>
                <td class="center">기획운영팀</td>
                <td class="center">98.5%</td>
                <td class="center">최종 검수 중</td>
              </tr>
              <tr>
                <td class="center">과제 2</td>
                <td>연간 운영 예산 집행 현황 정산 및 감사 대응</td>
                <td class="center">경영지원실</td>
                <td class="center">100.0%</td>
                <td class="center">완료</td>
              </tr>
              <tr>
                <td class="center">과제 3</td>
                <td>협력사 품질 관리 및 정기 보안 점검 체계 구축</td>
                <td class="center">품질보증팀</td>
                <td class="center">94.0%</td>
                <td class="center">12/22 완료 예정</td>
              </tr>
              <tr>
                <td class="center">과제 4</td>
                <td>2027년도 신규 사업 타당성 사전 검토 보고</td>
                <td class="center">전략기획팀</td>
                <td class="center">92.0%</td>
                <td class="center">초안 작성 완료</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="hwp-section">
          <h2>3. 향후 추진 일정</h2>
          <p>◦ <b>2026. 12. 18.(금)</b> : 부서별 최종 실적 데이터 취합 및 교차 검증 완료</p>
          <p>◦ <b>2026. 12. 23.(수)</b> : 임원 보고 및 2027년도 사업 계획 최종 확정</p>
          <p>◦ <b>2026. 12. 29.(화)</b> : 전사 공유 및 차년도 1분기 실행 과제 착수</p>
        </div>
      </div>
    </div>`;
  }

  function renderAiCamouflage(container) {
    container.innerHTML = `<div class="ai-boss-wrap">
      <div class="ai-boss-inner">
        <div class="ai-msg-user">
          <div class="ai-user-bubble">2026년 4분기 부서별 핵심 KPI 달성 현황과 차년도 실행 전략 초안을 임원 보고용으로 요약해줘.</div>
        </div>
        <div class="ai-msg-assistant">
          <div class="ai-avatar">✦</div>
          <div class="ai-assistant-body">
            <h3>2026 Q4 핵심 성과 요약 및 2027 실행 전략(초안)</h3>
            <p>당해 연도 4분기 주요 지표 집계 결과, 전사 목표 대비 <b>101.5%</b>의 안정적인 달성률을 기록했습니다. 핵심 요약과 차년도 우선 과제는 다음과 같습니다.</p>
            <h4>1. 주요 성과 하이라이트</h4>
            <ul>
              <li><b>매출 및 수익성</b>: 영업1본부 및 마케팅 캠페인 호조로 4분기 매출 6,039백만원(전년 동기 대비 +8.9%), 영업이익률 28.0% 달성.</li>
              <li><b>프로세스 효율화</b>: 내부 데이터 정산 및 보고 자동화 도입으로 월말 마감 리드타임 약 22% 단축.</li>
              <li><b>품질 및 SLA</b>: 고객지원센터 평균 응답률 99.4% 유지, 협력사 정기 보안 점검 무결점 통과.</li>
            </ul>
            <h4>2. 2027년 1분기 핵심 실행 과제</h4>
            <ul>
              <li><b>수요 예측 고도화</b>: 분기별 변동성 완화를 위한 데이터 기반 리소스 배분 모델 시범 적용 (1월 착수).</li>
              <li><b>협업 표준화</b>: 부서 간 산출물 템플릿 통합 및 주간 이슈 트래킹 대시보드 고도화.</li>
              <li><b>비용 최적화</b>: 인프라 운영비 및 외주 계약 조건 재검토를 통한 고정비 5% 절감 목표.</li>
            </ul>
            <p class="ai-boss-foot">필요하시면 위 항목을 바탕으로 PPT 슬라이드 구성안이나 세부 예산표 초안도 이어서 작성해 드리겠습니다.</p>
          </div>
        </div>
      </div>
    </div>`;
  }

  function renderBossDocument(themeId, containerEl, codeFile, breadcrumbEl) {
    if (themeId === 'excel') {
      renderExcelCamouflage(containerEl);
      if (breadcrumbEl) breadcrumbEl.textContent = 'Sheet1 › 2026_Q4_실적집계표.xlsx';
    } else if (themeId === 'notepad') {
      renderNotepadCamouflage(containerEl);
      if (breadcrumbEl) breadcrumbEl.textContent = '회의록_정리.txt';
    } else if (themeId === 'hwp') {
      renderHwpCamouflage(containerEl);
      if (breadcrumbEl) breadcrumbEl.textContent = '1쪽 / 2쪽 · 본문 (함초롬바탕 10pt)';
    } else if (themeId === 'ai') {
      renderAiCamouflage(containerEl);
      if (breadcrumbEl) breadcrumbEl.textContent = 'AI Assistant 4o › 2026 Q4 KPI 보고서 초안';
    } else {
      window.FakeCode.renderFakeFile(codeFile, containerEl, breadcrumbEl);
    }
  }

  window.CamouflageThemes = {
    THEMES,
    ORDER: ['vscode', 'excel', 'notepad', 'hwp', 'ai'],
    renderBossDocument,
    moveExcelBossSelection,
  };
})();
