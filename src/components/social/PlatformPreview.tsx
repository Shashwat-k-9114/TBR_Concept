"use client";

import { useState } from "react";
import { Bookmark, Heart, MessageCircle, MoreHorizontal, Play, Repeat2, Send, Share2, ThumbsUp, Globe2, BadgeCheck, Music2, Eye } from "lucide-react";
import { Glyph, PLATFORM_NAME } from "./Glyph";

export type PreviewProps = { platforms: string[]; format: string; title: string; caption: string; hashtags: string; image: string | null; images: number; video: string | null; when?: string | null };

const HANDLE = "thebelievingroom", NAME = "The Believing Room", AVATAR = "/brand/show-emblem-96.webp";
const tagify = (t: string) => t.split(/(\s+)/).map((w, i) => (/^#\w+/.test(w) || /^@\w+/.test(w) ? <span key={i} className="pv-tag">{w}</span> : w));

function Media({ image, video, ratio, label }: { image: string | null; video: string | null; ratio: string; label?: string }) {
  if (video) return <video className="pv-media" src={video} muted playsInline loop autoPlay style={{ aspectRatio: ratio }} />;
  if (image) return <img className="pv-media" src={image} alt="" style={{ aspectRatio: ratio }} />;
  return <div className="pv-media pv-empty" style={{ aspectRatio: ratio }}><span>{label ?? "Add an image or video"}</span></div>;
}

function Instagram({ p }: { p: PreviewProps }) {
  const reel = p.format === "reel" || p.format === "story" || (!!p.video && p.format !== "post");
  if (reel) return (
    <div className="pv pv-ig pv-reel">
      <Media image={p.image} video={p.video} ratio="9 / 16" label="Reel cover" />
      <div className="pv-reel-ui">
        <div className="pv-reel-side"><span><Heart size={24} />1.2k</span><span><MessageCircle size={24} />48</span><span><Send size={24} /></span><span><MoreHorizontal size={22} /></span></div>
        <div className="pv-reel-foot">
          <div className="pv-row"><img src={AVATAR} alt="" className="pv-ava" /><b>{HANDLE}</b><span className="pv-follow">Follow</span></div>
          <p className="pv-cap pv-clamp2">{tagify(p.caption)}</p>
          <p className="pv-audio"><Music2 size={13} /> Original audio · {NAME}</p>
        </div>
      </div>
      {p.format === "story" && <div className="pv-story-bar"><i /></div>}
    </div>
  );
  return (
    <div className="pv pv-ig">
      <div className="pv-row pv-head"><span className="pv-ring"><img src={AVATAR} alt="" className="pv-ava" /></span><b>{HANDLE}</b><BadgeCheck size={14} className="pv-verified" /><MoreHorizontal size={18} className="pv-ml" /></div>
      <div style={{ position: "relative" }}>
        <Media image={p.image} video={p.video} ratio="4 / 5" />
        {p.images > 1 && <span className="pv-count">1/{p.images}</span>}
      </div>
      {p.images > 1 && <div className="pv-dots">{Array.from({ length: Math.min(p.images, 10) }, (_, i) => <i key={i} data-on={i === 0 || undefined} />)}</div>}
      <div className="pv-row pv-actions"><Heart size={24} /><MessageCircle size={24} /><Send size={22} /><Bookmark size={22} className="pv-ml" /></div>
      <div className="pv-body">
        <b className="pv-likes">1,248 likes</b>
        <p className="pv-cap"><b>{HANDLE}</b> {tagify(p.caption)}{p.hashtags && <><br /><br />{tagify(p.hashtags)}</>}</p>
        <p className="pv-meta">View all 48 comments</p>
        <p className="pv-time">{p.when ?? "Just now"}</p>
      </div>
    </div>
  );
}

function LinkedIn({ p }: { p: PreviewProps }) {
  return (
    <div className="pv pv-li">
      <div className="pv-row pv-head"><img src={AVATAR} alt="" className="pv-ava pv-ava-sq" /><div><b>{NAME}</b><small>4,812 followers</small><small>{p.when ?? "Now"} · <Globe2 size={11} /></small></div><span className="pv-ml pv-li-follow">+ Follow</span></div>
      <p className="pv-cap pv-li-text">{tagify(p.caption)}{p.hashtags && <><br /><br />{tagify(p.hashtags)}</>}</p>
      {(p.image || p.video) && <Media image={p.image} video={p.video} ratio={p.format === "article" ? "1.91 / 1" : "1.2 / 1"} />}
      {p.format === "article" && <div className="pv-li-article"><b>{p.title || "Article title"}</b><small>thebelievingroom.com</small></div>}
      <div className="pv-li-stats"><span className="pv-li-react"><i>👍</i><i>👏</i><i>❤️</i> 312</span><span>24 comments · 9 reposts</span></div>
      <div className="pv-row pv-li-actions"><span><ThumbsUp size={18} />Like</span><span><MessageCircle size={18} />Comment</span><span><Repeat2 size={18} />Repost</span><span><Send size={18} />Send</span></div>
    </div>
  );
}

function YouTube({ p }: { p: PreviewProps }) {
  if (p.format === "short" || p.format === "reel") return (
    <div className="pv pv-yt pv-reel">
      <Media image={p.image} video={p.video} ratio="9 / 16" label="Short" />
      <div className="pv-reel-ui">
        <div className="pv-reel-side"><span><ThumbsUp size={22} />2.4k</span><span><MessageCircle size={22} />96</span><span><Share2 size={22} />Share</span></div>
        <div className="pv-reel-foot"><div className="pv-row"><img src={AVATAR} alt="" className="pv-ava" /><b>@{HANDLE}</b><span className="pv-yt-sub">Subscribe</span></div><p className="pv-cap pv-clamp2">{p.title || p.caption}</p></div>
      </div>
    </div>
  );
  return (
    <div className="pv pv-yt">
      <div style={{ position: "relative" }}>
        <Media image={p.image} video={p.video} ratio="16 / 9" label="Thumbnail" />
        <span className="pv-yt-dur">12:48</span>
        {!p.video && <span className="pv-yt-play"><Play size={20} fill="#fff" /></span>}
      </div>
      <div className="pv-row pv-yt-info"><img src={AVATAR} alt="" className="pv-ava" /><div><b className="pv-clamp2">{p.title || "Video title"}</b><small>{NAME} · 18K views · {p.when ?? "now"}</small></div><MoreHorizontal size={18} className="pv-ml" /></div>
    </div>
  );
}

function X({ p }: { p: PreviewProps }) {
  const text = `${p.caption}${p.hashtags ? `\n\n${p.hashtags}` : ""}`;
  return (
    <div className="pv pv-x">
      <div className="pv-row" style={{ alignItems: "flex-start" }}>
        <img src={AVATAR} alt="" className="pv-ava" />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="pv-row pv-x-name"><b>{NAME}</b><BadgeCheck size={15} className="pv-x-check" /><span>@thbelievingroom · {p.when ?? "now"}</span></div>
          <p className="pv-cap">{tagify(text.slice(0, 280))}{text.length > 280 && <span className="pv-over">{text.slice(280)}</span>}</p>
          {(p.image || p.video) && <Media image={p.image} video={p.video} ratio="16 / 9" />}
          <div className="pv-row pv-x-actions"><span><MessageCircle size={16} />18</span><span><Repeat2 size={16} />42</span><span><Heart size={16} />310</span><span><Eye size={16} />12K</span><Bookmark size={16} /></div>
        </div>
      </div>
    </div>
  );
}

function Facebook({ p }: { p: PreviewProps }) {
  return (
    <div className="pv pv-fb">
      <div className="pv-row pv-head"><img src={AVATAR} alt="" className="pv-ava" /><div><b>{NAME}</b><small>{p.when ?? "Just now"} · <Globe2 size={11} /></small></div><MoreHorizontal size={18} className="pv-ml" /></div>
      <p className="pv-cap pv-li-text">{tagify(p.caption)}</p>
      {(p.image || p.video) && <Media image={p.image} video={p.video} ratio="1.2 / 1" />}
      <div className="pv-li-stats"><span>👍❤️ 214</span><span>31 comments · 12 shares</span></div>
      <div className="pv-row pv-li-actions"><span><ThumbsUp size={18} />Like</span><span><MessageCircle size={18} />Comment</span><span><Share2 size={18} />Share</span></div>
    </div>
  );
}

/** How the post will look in each platform's own feed. Counts are placeholders, labelled as such below. */
export function PlatformPreview(props: PreviewProps) {
  const list = props.platforms.length ? props.platforms : ["instagram"];
  const [tab, setTab] = useState(list[0]);
  const cur = list.includes(tab) ? tab : list[0];
  return (
    <div className="pv-wrap" data-p={cur}>
      <div className="pv-tabs" role="tablist" aria-label="Preview on">
        {list.map((p) => <button key={p} type="button" role="tab" aria-selected={p === cur} onClick={() => setTab(p)}><Glyph p={p} size={15} />{PLATFORM_NAME[p] ?? p}</button>)}
      </div>
      <div className="pv-phone">
        {cur === "instagram" && <Instagram p={props} />}
        {cur === "linkedin" && <LinkedIn p={props} />}
        {cur === "youtube" && <YouTube p={props} />}
        {cur === "x" && <X p={props} />}
        {cur === "facebook" && <Facebook p={props} />}
      </div>
      <p className="pv-note">Layout preview. Likes, views and follower counts are placeholders, not real numbers.</p>
    </div>
  );
}
