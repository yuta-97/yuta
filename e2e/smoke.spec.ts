import {
  expect,
  test,
  type Locator,
  type Page,
  type Request,
  type Response,
} from "@playwright/test";
import { CASE_STUDIES } from "../src/data/case-studies";

// src/app/sitemap.ts의 SITE_URL과 같은 값이다.
const SITE_ORIGIN = "https://yuta-97.vercel.app";
const FEATURED_COUNT = 5;
const TOTAL_COUNT = 9;

const NAV_ANCHORS = [
  { name: "소개", id: "about" },
  { name: "경력", id: "experience" },
  { name: "사례", id: "projects" },
  { name: "연락", id: "contact" },
] as const;

// 로컬 production 서버에는 Vercel이 주입하는 /_vercel/* 스크립트가 없어 404가 난다.
// 같은 출처(로컬 서버)의 /_vercel/ script가 404인 응답만 예외로 둔다.
const isLocalVercelScript404 = (
  response: Response,
  baseURL: string | undefined,
) => {
  const url = new URL(response.url());
  return (
    response.status() === 404 &&
    response.request().resourceType() === "script" &&
    url.origin === new URL(baseURL ?? "").origin &&
    url.pathname.startsWith("/_vercel/")
  );
};

const trackErrors = (page: Page, baseURL: string | undefined) => {
  const errors: string[] = [];
  // 위에서 예외로 둔 404 script 요청. 브라우저는 이를 ERR_ABORTED 로드 실패와
  // MIME 오류 콘솔 메시지로도 보고하므로 같은 요청에서 나온 것만 함께 예외로 둔다.
  const ignoredRequests = new WeakSet<Request>();
  const ignoredUrls = new Set<string>();

  page.on("pageerror", error => errors.push(`pageerror: ${error.message}`));
  page.on("console", message => {
    if (message.type() !== "error") return;
    // 리소스 로딩 실패는 아래 response·requestfailed 핸들러에서 URL과 함께 기록한다.
    if (message.text().startsWith("Failed to load resource")) return;
    if (
      message.text().includes("MIME type") &&
      ignoredUrls.has(message.location().url)
    ) {
      return;
    }
    errors.push(`console: ${message.text()}`);
  });
  page.on("requestfailed", request => {
    const failure = request.failure()?.errorText ?? "";
    const isAborted = failure.includes("ERR_ABORTED");
    // 이동·전환 중 취소된 이미지·prefetch 요청은 오류가 아니다. 문서·script·css·font는 취소도 오류로 본다.
    const isAbortable = !["document", "script", "stylesheet", "font"].includes(
      request.resourceType(),
    );
    if (isAborted && isAbortable) return;
    if (isAborted && ignoredRequests.has(request)) return;
    errors.push(`requestfailed: ${request.url()} ${failure}`);
  });
  page.on("response", response => {
    if (isLocalVercelScript404(response, baseURL)) {
      ignoredRequests.add(response.request());
      ignoredUrls.add(response.url());
      return;
    }
    if (response.status() >= 400) {
      errors.push(`${response.status()} ${response.url()}`);
    }
  });

  return errors;
};

// toBeVisible()은 opacity: 0인 요소도 보이는 것으로 보므로 조상까지 포함한 불투명도를 따로 확인한다.
const effectiveOpacity = (element: Element) => {
  let opacity = 1;
  for (let node: Element | null = element; node; node = node.parentElement) {
    opacity *= Number.parseFloat(getComputedStyle(node).opacity);
  }
  return opacity;
};

const expectAllVisible = async (locator: Locator) => {
  const count = await locator.count();
  for (let index = 0; index < count; index += 1) {
    const item = locator.nth(index);
    await expect(item).toBeVisible();
    await expect.poll(() => item.evaluate(effectiveOpacity)).toBe(1);
  }
};

const projectHrefs = (page: Page) =>
  page
    .locator('#projects article a[href^="/project/"]')
    .evaluateAll(links => links.map(link => link.getAttribute("href")));

test.describe("페이지 응답", () => {
  test("데이터의 사례는 9개다", () => {
    expect(CASE_STUDIES).toHaveLength(TOTAL_COUNT);
  });

  test("홈이 200이고 오류 없이 열린다", async ({ page, request, baseURL }) => {
    const direct = await request.get("/", { maxRedirects: 0 });
    expect(direct.status()).toBe(200);

    const errors = trackErrors(page, baseURL);
    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    await expect(page.locator("main#main-content")).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(errors).toEqual([]);
  });

  for (const study of CASE_STUDIES) {
    test(`사례 /project/${study.slug}가 200이고 오류 없이 열린다`, async ({
      page,
      request,
      baseURL,
    }) => {
      const path = `/project/${study.slug}`;
      // 다른 사례로 redirect되어도 통과하지 않도록 redirect 없이 직접 확인한다.
      const direct = await request.get(path, { maxRedirects: 0 });
      expect(direct.status()).toBe(200);

      const errors = trackErrors(page, baseURL);
      const response = await page.goto(path);

      expect(response?.status()).toBe(200);
      expect(new URL(page.url()).pathname).toBe(path);
      await expect(page.locator("h1")).toHaveText(study.title);
      await page.waitForLoadState("networkidle");
      expect(errors).toEqual([]);
    });
  }

  test("sitemap.xml이 200이고 홈과 사례 전체를 담는다", async ({ request }) => {
    const response = await request.get("/sitemap.xml", { maxRedirects: 0 });
    expect(response.status()).toBe(200);

    const body = await response.text();
    expect(body).toContain(`<loc>${SITE_ORIGIN}</loc>`);
    for (const { slug } of CASE_STUDIES) {
      expect(body).toContain(`<loc>${SITE_ORIGIN}/project/${slug}</loc>`);
    }
  });

  test("robots.txt가 200이고 sitemap을 가리킨다", async ({ request }) => {
    const response = await request.get("/robots.txt", { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain("sitemap.xml");
  });

  test("없는 slug는 404다", async ({ page, request }) => {
    const direct = await request.get("/project/does-not-exist", {
      maxRedirects: 0,
    });
    expect(direct.status()).toBe(404);

    const response = await page.goto("/project/does-not-exist");
    expect(response?.status()).toBe(404);
  });
});

test.describe("내비게이션", () => {
  test("anchor가 실제 section id와 맞는다", async ({ page }) => {
    await page.goto("/");

    const nav = page.getByRole("navigation", { name: "주요 탐색" });

    for (const { name, id } of NAV_ANCHORS) {
      const link = nav.getByRole("link", { name, exact: true });

      await expect(link).toHaveAttribute("href", `/#${id}`);
      await expect(page.locator(`section#${id}`)).toHaveCount(1);

      await link.click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(page.locator(`section#${id}`)).toBeInViewport();
    }
  });
});

test.describe("사례 필터", () => {
  test("기본은 대표 사례 5개, 전체는 9개다", async ({ page }) => {
    await page.goto("/");

    const cards = page.locator("#projects article");
    const featured = page.getByRole("button", { name: "대표 사례" });
    const all = page.getByRole("button", { name: "전체", exact: true });

    const featuredHrefs = CASE_STUDIES.filter(study => study.featured)
      .map(study => `/project/${study.slug}`)
      .sort();
    const allHrefs = CASE_STUDIES.map(study => `/project/${study.slug}`).sort();
    expect(featuredHrefs).toHaveLength(FEATURED_COUNT);

    await expect(featured).toHaveAttribute("aria-pressed", "true");
    await expect(cards).toHaveCount(FEATURED_COUNT);
    await expectAllVisible(cards);
    expect((await projectHrefs(page)).sort()).toEqual(featuredHrefs);

    await all.click();
    await expect(all).toHaveAttribute("aria-pressed", "true");
    await expect(cards).toHaveCount(TOTAL_COUNT);
    await expectAllVisible(cards);
    expect((await projectHrefs(page)).sort()).toEqual(allHrefs);

    await featured.click();
    await expect(cards).toHaveCount(FEATURED_COUNT);
    await expectAllVisible(cards);
    expect((await projectHrefs(page)).sort()).toEqual(featuredHrefs);
  });
});

// 열린 창 안에 focus가 실제로 들어와 있는지(그리고 바깥 요소가 아닌지) 확인한다.
const expectFocusInside = (dialog: Locator) =>
  expect(dialog.locator(":focus")).toHaveCount(1);

// 창 안 버튼 중 현재 focus가 있는 요소의 순서. 창 안 버튼이 아니면 -1이다.
// 라벨이 같은 다른 요소와 구분하도록 이름이 아닌 요소 자체로 비교한다.
const focusedDialogButton = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll("dialog button")).indexOf(
      document.activeElement as HTMLButtonElement,
    ),
  );

type FocusWindow = Window & { __focusEscapes?: string[] };

// 입력 사이에 일시적으로 창 밖(또는 브라우저 UI)으로 나갔다 돌아오는 경우도 잡도록
// focus 이동을 이벤트로 기록한다.
const recordFocusEscapes = (page: Page) =>
  page.evaluate(() => {
    const dialogElement = document.querySelector("dialog")!;
    const escapes: string[] = [];
    (window as FocusWindow).__focusEscapes = escapes;
    document.addEventListener("focusin", event => {
      if (!dialogElement.contains(event.target as Node)) {
        escapes.push(`focusin: ${(event.target as Element).tagName}`);
      }
    });
    document.addEventListener("focusout", event => {
      if (!event.relatedTarget) escapes.push("focusout: no target");
    });
  });

const focusEscapes = (page: Page) =>
  page.evaluate(() => (window as FocusWindow).__focusEscapes);

// React의 effect cleanup 등 상태 변경 뒤에 이어지는 focus 이동까지 끝나도록 기다린다.
// 이걸 하지 않으면 native 동작이 만든 일시적인 focus 상태에서 toBeFocused()가 먼저 통과한다.
const settle = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => setTimeout(resolve, 300)),
        ),
      ),
  );

const galleryStudy = () => {
  const study = CASE_STUDIES.find(item => (item.screenshots?.length ?? 0) >= 2);
  expect(study, "스크린샷이 2장 이상인 사례가 필요하다").toBeDefined();
  return { slug: study!.slug, screenshots: study!.screenshots! };
};

test.describe("확대 창", () => {
  test("열기, 다음 이미지, Esc로 닫기", async ({ page }) => {
    const study = galleryStudy();
    const { screenshots } = study;

    await page.goto(`/project/${study.slug}`);
    await page
      .getByRole("button", { name: `${screenshots[0].caption} 크게 보기` })
      .click();

    const dialog = page.getByRole("dialog");
    const image = dialog.getByRole("img");
    const isLoaded = (element: Element) =>
      (element as HTMLImageElement).complete &&
      (element as HTMLImageElement).naturalWidth > 0;

    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: screenshots[0].caption }),
    ).toBeVisible();
    await expect(dialog.getByText(`1 / ${screenshots.length}`)).toBeVisible();
    await expect(image).toHaveAttribute("alt", screenshots[0].caption);
    await expect(image).toHaveAttribute(
      "src",
      new RegExp(encodeURIComponent(screenshots[0].url)),
    );
    await expect.poll(() => image.evaluate(isLoaded)).toBe(true);

    await dialog.getByRole("button", { name: "다음 →" }).click();
    await expect(
      dialog.getByRole("heading", { name: screenshots[1].caption }),
    ).toBeVisible();
    await expect(dialog.getByText(`2 / ${screenshots.length}`)).toBeVisible();
    await expect(image).toHaveAttribute("alt", screenshots[1].caption);
    await expect(image).toHaveAttribute(
      "src",
      new RegExp(encodeURIComponent(screenshots[1].url)),
    );
    await expect.poll(() => image.evaluate(isLoaded)).toBe(true);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("Tab을 여러 번 눌러도 focus가 창 안에 머문다", async ({ page }) => {
    const study = galleryStudy();

    await page.goto(`/project/${study.slug}`);
    await page
      .getByRole("button", {
        name: `${study.screenshots[0].caption} 크게 보기`,
      })
      .click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // 열리면 focus가 창 안으로 들어온다.
    await expectFocusInside(dialog);

    await recordFocusEscapes(page);

    // 창 안의 버튼은 3개(닫기, 이전, 다음)이므로 한 바퀴를 넘겨 여러 번 누른다.
    // 매번 focus가 다른 버튼으로 실제로 옮겨 가고, 세 버튼을 모두 방문해야 한다.
    await expect(dialog.getByRole("button")).toHaveCount(3);

    for (const key of ["Tab", "Shift+Tab"]) {
      const visited = new Set<number>([await focusedDialogButton(page)]);

      for (let count = 0; count < 8; count += 1) {
        const before = await focusedDialogButton(page);
        await page.keyboard.press(key);
        await expectFocusInside(dialog);
        const after = await focusedDialogButton(page);
        expect(after).toBeGreaterThanOrEqual(0);
        expect(after).not.toBe(before);
        visited.add(after);
      }

      expect([...visited].sort()).toEqual([0, 1, 2]);
    }

    expect(await focusEscapes(page)).toEqual([]);
  });

  test("'다음 →'을 Enter로 눌러도 focus가 그 버튼에 남는다", async ({
    page,
  }) => {
    const study = galleryStudy();
    const { screenshots } = study;

    await page.goto(`/project/${study.slug}`);
    await page
      .getByRole("button", { name: `${screenshots[0].caption} 크게 보기` })
      .click();

    const dialog = page.getByRole("dialog");
    const next = dialog.getByRole("button", { name: "다음 →" });
    await expectFocusInside(dialog);
    await next.focus();
    await expect(next).toBeFocused();
    await recordFocusEscapes(page);

    await page.keyboard.press("Enter");
    await expect(
      dialog.getByRole("heading", { name: screenshots[1].caption }),
    ).toBeVisible();
    await settle(page);
    await expect(next).toBeFocused();
    expect(await focusEscapes(page)).toEqual([]);
  });

  test("Esc로 닫으면 열었던 썸네일로 focus가 돌아온다", async ({ page }) => {
    const study = galleryStudy();
    const { screenshots } = study;

    await page.goto(`/project/${study.slug}`);
    // 첫 썸네일이 아닌 것으로 열어 "처음 요소로 이동"과 구분한다.
    const thumbnail = page.getByRole("button", {
      name: `${screenshots[1].caption} 크게 보기`,
    });
    await thumbnail.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    // 닫기 전에 focus가 창 안으로 옮겨 가 있어야 "복귀"를 확인할 수 있다.
    await expectFocusInside(dialog);
    await expect(thumbnail).not.toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await settle(page);
    await expect(thumbnail).toBeFocused();
  });
});

test.describe("모바일 메뉴", () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test("Esc로 닫히고 메뉴 버튼으로 focus가 돌아온다", async ({ page }) => {
    await page.goto("/");

    const nav = page.getByRole("navigation", { name: "주요 탐색" });
    const menu = page.locator("#mobile-navigation");
    const openButton = nav.getByRole("button", { name: "메뉴 열기" });

    await openButton.click();
    await expect(menu).toBeVisible();

    // focus를 메뉴 안으로 옮겨 두어, 복귀가 "원래 버튼에 남아 있던 것"이 아님을 보장한다.
    const firstLink = menu.getByRole("link").first();
    await firstLink.focus();
    await expect(firstLink).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await settle(page);
    await expect(nav.getByRole("button", { name: "메뉴 열기" })).toBeFocused();
  });
});

test.describe("공유 이미지", () => {
  const pages = [
    { path: "/", label: "홈" },
    ...CASE_STUDIES.map(study => ({
      path: `/project/${study.slug}`,
      label: study.slug,
    })),
  ];

  for (const { path, label } of pages) {
    test(`${label}의 og:image가 200 image/png다`, async ({ page, request }) => {
      await page.goto(path);

      const content = await page
        .locator('meta[property="og:image"]')
        .getAttribute("content");
      expect(content, "og:image 메타가 필요하다").toBeTruthy();

      // 홈은 /opengraph-image, 사례는 /project/<slug>/opengraph-image여야 한다.
      const url = new URL(content!);
      const expectedPath = `${path === "/" ? "" : path}/opengraph-image`;
      expect(url.origin).toBe(SITE_ORIGIN);
      expect(url.pathname).toBe(expectedPath);

      // metadataBase가 운영 도메인이므로 경로만 떼어 로컬 서버로 요청한다.
      // 요청마다 본문이 달라지지 않는지 두 번 받아 비교한다.
      const target = `${url.pathname}${url.search}`;
      const response = await request.get(target, { maxRedirects: 0 });
      const again = await request.get(target, { maxRedirects: 0 });
      expect(response.status()).toBe(200);
      expect(again.status()).toBe(200);
      expect(response.headers()["content-type"].split(";")[0].trim()).toBe(
        "image/png",
      );

      const body = await response.body();
      expect((await again.body()).equals(body)).toBe(true);
      expect(body.byteLength).toBeGreaterThan(1000);
      // PNG 시그니처로 시작하고 IEND chunk로 끝나야 한다(잘린 PNG 거르기).
      expect(body.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect(body.subarray(-12).toString("hex")).toBe(
        "0000000049454e44ae426082",
      );

      // 이미 받은 본문 그대로 브라우저에서 디코딩해 크기를 확인한다.
      const size = await page.evaluate(
        src =>
          new Promise<[number, number]>((resolve, reject) => {
            const image = new Image();
            image.onload = () =>
              resolve([image.naturalWidth, image.naturalHeight]);
            image.onerror = () => reject(new Error("PNG 디코딩 실패"));
            image.src = src;
          }),
        `data:image/png;base64,${body.toString("base64")}`,
      );
      expect(size).toEqual([1200, 630]);
    });
  }
});

test.describe("모바일 375px", () => {
  test.use({ viewport: { width: 375, height: 800 } });

  const paths = ["/", ...CASE_STUDIES.map(study => `/project/${study.slug}`)];

  for (const path of paths) {
    test(`${path}에 가로 넘침이 없다`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      expect(new URL(page.url()).pathname).toBe(path);
      await page.waitForLoadState("networkidle");

      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));

      expect(clientWidth).toBe(375);
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  }
});
