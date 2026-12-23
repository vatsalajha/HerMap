"use client";
import { Printer } from "lucide-react";
export const Print = ({ text = "Print" }: { text?: string }) => <button className="btn main" onClick={() => window.print()}><Printer size={20} aria-hidden />{text}</button>;
