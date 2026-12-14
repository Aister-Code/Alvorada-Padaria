import type { BasketScope } from "./BasketControl";
import type { QueueNoticeScope } from "../dashboard/_lib/useOperationalQueueNotices";
/** DEC371: retired operational queue; original events remain in order history. */
export function BasketQueue(_props: {
  scope: BasketScope;
  noticeScope?: QueueNoticeScope;
}) {
  void _props;
  return null;
}
