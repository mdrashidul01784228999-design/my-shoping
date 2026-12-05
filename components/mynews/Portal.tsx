"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * পপআপ/লাইটবক্স/শীটকে কার্ডের বাইরে (.mn-app এর সরাসরি ভেতরে) বসায়।
 * কারণ: .mn-card ও .mn-chat এ backdrop-filter/transform আছে — তাই ভেতরের position:fixed আসলে স্ক্রিন নয়,
 * কার্ডের মাপেই আটকে যেত (ছবি বড় করলে কার্ডের ভেতরেই কাটা পড়ত)।
 */
export default function Portal({ children }: { children: React.ReactNode }) {
  const [host, setHost] = useState<Element | null>(null);
  useEffect(() => { setHost(document.querySelector(".mn-app") ?? document.body); }, []);
  return host ? createPortal(children, host) : null;
}
