import { Phone, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLogTouch } from "@/hooks/useLeads";

function sanitize(phone: string) {
  return phone.replace(/[^0-9]/g, "");
}

export function ContactButtons({ leadId, phone, size = "icon" }: { leadId?: string; phone: string; size?: "icon" | "sm" | "default" }) {
  const log = useLogTouch();
  const countryCode = (window as unknown as { __crmSettings?: { countryCode?: string } }).__crmSettings?.countryCode ?? "91";
  const num = sanitize(phone);
  const wa = `https://wa.me/${countryCode}${num}`;
  const tel = `tel:${num}`;

  const onCall = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (leadId) log.mutate({ id: leadId, kind: "call" });
    window.location.href = tel;
  };
  const onWhatsApp = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (leadId) log.mutate({ id: leadId, kind: "whatsapp" });
    window.open(wa, "_blank");
  };

  if (size === "icon") {
    return (
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon-sm" onClick={onCall} title={`Call ${phone}`} className="text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-950">
          <Phone className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={onWhatsApp} title="Open WhatsApp" className="text-green-600 hover:bg-green-100 dark:hover:bg-green-950">
          <MessageCircle className="h-4 w-4" />
        </Button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size={size} onClick={onCall}>
        <Phone className="h-4 w-4" /> Call
      </Button>
      <Button size={size} className="bg-green-600 hover:bg-green-700" onClick={onWhatsApp}>
        <MessageCircle className="h-4 w-4" /> WhatsApp
      </Button>
    </div>
  );
}
