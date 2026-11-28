import {
  Component,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { useMutation, useQuery } from "convex/react";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  ArrowUpRight,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { Product } from "./ProductSheet";
import { toast } from "@/components/providers/operationToast";
import { CatalogCampaignComboOffer } from "./CatalogCampaignComboOffer";
import {
  campaignMediaUrl,
  catalogCampaignApi,
  type CatalogCampaignFrame,
} from "./catalogCampaignApi";

const reduceMotion = () =>
  typeof window !== "undefined" &&
  Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
const minute = () => Math.floor(Date.now() / 60_000);

type Props = {
  cover: string;
  announcementVisible: boolean;
  staffNavigation: boolean;
  onProduct: (product: Product) => void;
  onCombo?: (product: Product) => void;
};
type Slide = { frame: CatalogCampaignFrame; product?: Product };
function CampaignCover({ src }: { src: string }) {
  return (
    <div className="absolute inset-0">
      <img
        src={src}
        alt=""
        className="h-full w-full object-cover object-center"
        loading="eager"
        decoding="async"
      />
    </div>
  );
}
class CampaignBoundary extends Component<Props, { unavailable: boolean }> {
  state = { unavailable: false };
  static getDerivedStateFromError() {
    return { unavailable: true };
  }
  render() {
    return this.state.unavailable ? (
      <CampaignCover src={this.props.cover} />
    ) : (
      <CampaignRotation {...this.props} />
    );
  }
}
export function CatalogCampaignBanner(props: Props) {
  return <CampaignBoundary {...props} />;
}

function CampaignRotation(props: Props) {
  const [refresh, setRefresh] = useState(minute);
  const storefront = useQuery(catalogCampaignApi.storefront, { refresh });
  const products = useQuery(
    api.catalog.list.listProducts,
    storefront?.frames?.length ? {} : "skip",
  );
  useEffect(() => {
    const update = () => setRefresh(minute());
    const timer = window.setInterval(update, 15_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const promotions = (storefront?.frames ?? []).flatMap((frame): Slide[] => {
    if (frame.combo) return [{ frame }];
    const product = products?.find(
      (p) => p._id === frame.productId && p.sellable,
    );
    return product ? [{ frame, product: product as Product }] : [];
  });
  if (!promotions.length) return <CampaignCover src={props.cover} />;
  return (
    <CampaignSlides
      {...props}
      slides={storefront?.includeCover ? [...promotions, null] : promotions}
    />
  );
}

function CampaignSlides({
  cover,
  announcementVisible,
  staffNavigation,
  onProduct,
  onCombo,
  slides,
}: Props & {
  slides: (Slide | null)[];
}) {
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(() => !reduceMotion());
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [offer, setOffer] = useState<{
    frame: CatalogCampaignFrame;
    clickId: Id<"catalogCampaignClicks">;
  } | null>(null);
  const gesture = useRef<{ x: number; y: number; id: number } | null>(null);
  const suppressClick = useRef(false);
  const submitting = useRef(false);
  const video = useRef<HTMLVideoElement>(null);
  const register = useMutation(catalogCampaignApi.open);
  const count = slides.length;
  const index = count ? position % count : 0;
  const current = slides[index];
  const running =
    playing && visible && !hovered && !focused && !busy && !dragging && !offer;
  const duration = current?.frame.seconds ?? 6;
  const videoUrl = current?.frame.video
    ? campaignMediaUrl(current.frame.url)
    : undefined;

  useEffect(() => {
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const respectMotion = () => setPlaying(!motion?.matches);
    const reflectVisibility = () => setVisible(!document.hidden);
    motion?.addEventListener?.("change", respectMotion);
    document.addEventListener("visibilitychange", reflectVisibility);
    return () => {
      motion?.removeEventListener?.("change", respectMotion);
      document.removeEventListener("visibilitychange", reflectVisibility);
    };
  }, []);
  useEffect(() => {
    if (!running || count < 2) return;
    const timer = window.setTimeout(
      () => setPosition((value) => (value + 1) % count),
      duration * 1_000,
    );
    return () => window.clearTimeout(timer);
  }, [running, count, duration, index]);
  useEffect(() => {
    if (!videoUrl) return;
    if (playing && visible && !busy && !offer)
      void video.current?.play().catch(() => {});
    else video.current?.pause();
  }, [playing, visible, busy, videoUrl, offer]);

  const step = (offset: number) => {
    if (count > 1) setPosition((value) => (value + count + offset) % count);
  };
  async function openProduct() {
    if (!current || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    const { frame, product } = current;
    try {
      const clickId = await register({
        campaignId: frame.campaignId,
        assetId: frame.assetId,
        ...(frame.combo ? { comboVersion: frame.combo.version } : {}),
      });
      if (frame.combo) {
        if (!clickId) toast.error("Este combo não está mais disponível.");
        else setOffer({ frame, clickId });
      } else if (product) {
        onProduct({
          ...product,
          ...(clickId ? { campaignClickId: clickId } : {}),
        });
      }
    } catch {
      if (product) onProduct(product);
      else toast.error("Não foi possível abrir o combo.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  function endGesture(event: PointerEvent<HTMLButtonElement>) {
    const start = gesture.current;
    gesture.current = null;
    setDragging(false);
    if (start?.id !== event.pointerId) return;
    const dx = event.clientX - start.x,
      dy = event.clientY - start.y;
    if (Math.abs(dx) >= 32 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      suppressClick.current = true;
      step(dx < 0 ? 1 : -1);
    } else if (Math.hypot(dx, dy) < 10) {
      suppressClick.current = true;
      void openProduct();
    }
  }

  const imageProps = {
    className: "h-full w-full object-cover object-center",
    alt: "",
    loading: "eager" as const,
    decoding: "async" as const,
  };

  return (
    <div
      className="absolute inset-0 touch-pan-y"
      aria-label="Campanhas do cardápio"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => {
        if (event.target.matches(":focus-visible")) setFocused(true);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
      onKeyDown={(event) => {
        if (
          count > 1 &&
          (event.key === "ArrowLeft" || event.key === "ArrowRight")
        ) {
          event.preventDefault();
          step(event.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      {videoUrl ? (
        <video
          key={videoUrl}
          ref={video}
          src={videoUrl}
          poster={cover}
          muted
          playsInline
          loop
          preload="metadata"
          className={imageProps.className}
          aria-hidden
        />
      ) : (
        <img
          src={current ? campaignMediaUrl(current.frame.url) : cover}
          {...imageProps}
        />
      )}
      {current && (
        <button
          type="button"
          aria-label={`Ver ${current.frame.combo ? "combo" : "produto"} da campanha ${current.frame.title}`}
          aria-busy={busy}
          className="absolute inset-0 touch-pan-y bg-gradient-to-r from-black/90 via-black/35 to-transparent text-left"
          onPointerDown={(event) => {
            suppressClick.current = false;
            if (event.pointerType === "touch") {
              gesture.current = {
                x: event.clientX,
                y: event.clientY,
                id: event.pointerId,
              };
              setDragging(true);
            }
          }}
          onPointerUp={endGesture}
          onPointerCancel={() => {
            gesture.current = null;
            setDragging(false);
          }}
          onClick={(event) => {
            if (suppressClick.current && event.detail > 0) {
              suppressClick.current = false;
              return;
            }
            void openProduct();
          }}
        >
          <span
            className={`absolute left-[52px] right-12 grid max-w-[23rem] gap-0.5 ${announcementVisible ? "top-8" : "top-2.5"}`}
          >
            <span className="text-[9px] font-bold tracking-widest text-[#ffe1aa]">
              {current.frame.video ? "VÍDEO" : "LANÇAMENTO"}
            </span>
            <span className="truncate font-serif text-[19px] leading-tight font-bold text-[#fff7e6]">
              {current.frame.title}
            </span>
            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#ffe1aa]">
              {current.frame.combo ? "Ver combo" : "Ver produto"}{" "}
              <ArrowUpRight className="size-3" aria-hidden />
            </span>
          </span>
        </button>
      )}
      {offer?.frame.combo && onCombo && (
        <CatalogCampaignComboOffer
          title={offer.frame.title}
          combo={offer.frame.combo}
          onClose={() => setOffer(null)}
          onAdd={() => {
            const combo = offer.frame.combo;
            if (!combo?.items[0]) return;
            onCombo({
              _id: combo.items[0].productId,
              name: offer.frame.title,
              price: combo.totalCents / 100,
              description: combo.items
                .map((item) => `${item.quantity} × ${item.name}`)
                .join(" · "),
              imageUrl: offer.frame.video
                ? undefined
                : campaignMediaUrl(offer.frame.url),
              campaignCombo: true,
              campaignClickId: offer.clickId,
            });
            setOffer(null);
          }}
        />
      )}
      {count > 1 && (
        <>
          <button
            type="button"
            aria-label="Destaque anterior"
            onClick={() => step(-1)}
            className={`absolute grid size-11 place-items-center ${staffNavigation ? (announcementVisible ? "bottom-0 left-[49px]" : "bottom-0 left-0") : "top-1/2 left-0 -translate-y-1/2"}`}
          >
            <ChevronLeft
              className="size-7 rounded-full bg-black/75 p-1 text-white"
              aria-hidden
            />
          </button>
          <button
            type="button"
            aria-label="Próximo destaque"
            onClick={() => step(1)}
            className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center"
          >
            <ChevronRight
              className="size-7 rounded-full bg-black/75 p-1 text-white"
              aria-hidden
            />
          </button>
          <div className="absolute bottom-0 left-1/2 flex -translate-x-1/2 items-end">
            {slides.map((slide, i) => (
              <button
                type="button"
                key={slide?.frame.position ?? "cover"}
                aria-current={index === i}
                aria-label={slide?.frame.title ?? "Capa da Alvorada"}
                onClick={() => setPosition(i)}
                className="grid size-11 place-items-end justify-items-center pb-2"
              >
                <span
                  className={`size-2 rounded-full shadow-sm ${index === i ? "bg-[#ffefce]" : "bg-white/55"}`}
                />
              </button>
            ))}
          </div>
        </>
      )}
      {(count > 1 || videoUrl) && (
        <button
          type="button"
          aria-label={`${playing ? "Pausar" : "Retomar"} ${count > 1 ? "rotação" : "vídeo"}`}
          onClick={() => setPlaying((value) => !value)}
          className="absolute top-0 right-11 grid size-11 place-items-center"
        >
          {playing ? (
            <Pause
              className="size-5 rounded-full bg-black/60 p-0.5"
              aria-hidden
            />
          ) : (
            <Play
              className="size-5 rounded-full bg-black/60 p-0.5"
              aria-hidden
            />
          )}
        </button>
      )}
    </div>
  );
}
