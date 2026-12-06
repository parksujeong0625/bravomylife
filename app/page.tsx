import type { Metadata } from 'next';
import StageApp from '@/components/StageApp';
import { publicUrl, supabase } from '@/lib/server/supabase';
import { ko } from '@/lib/i18n/ko';
import { en } from '@/lib/i18n/en';
import { ja } from '@/lib/i18n/ja';

const dicts = { ko, en, ja } as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

// 공유 링크(?show=<id>)를 카카오톡·SNS에 붙였을 때 작품 제목·포스터가 미리보기로 나오게 함.
// 미리보기 봇은 JS를 실행하지 않으므로 서버에서 meta 태그를 채워야 함.
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  if (process.env.STATIC_EXPORT === '1') return {};
  const raw = (await searchParams).show;
  const id = Array.isArray(raw) ? raw[0] : raw;
  if (!id || !UUID.test(id)) return {};
  const sb = supabase();
  if (!sb) return {};
  try {
    const { data } = await sb
      .from('shows')
      .select('title,subtitle,genre,vocal,hero_name,locale,files')
      .eq('id', id)
      .eq('hidden', false)
      .maybeSingle();
    if (!data) return {};
    const d = dicts[(data.locale as keyof typeof dicts) ?? 'ko'] ?? ko;
    const genre = (d.genres as Record<string, { name: string }>)[data.genre]?.name ?? '';
    const vocal = (d.vocals as Record<string, { name: string }>)[data.vocal]?.name ?? '';
    const title = `${data.title} — CASTY STAGE`;
    const description = [data.subtitle, [genre, vocal].filter(Boolean).join(' · '), `${d.slogan} 🎭`]
      .filter(Boolean)
      .join(' | ');
    const poster = data.files?.poster ? publicUrl(sb, data.files.poster) : undefined;
    const images = poster ? [{ url: poster, alt: data.title }] : undefined;
    return {
      title,
      description,
      openGraph: { title, description, type: 'video.other', images },
      twitter: { card: poster ? 'summary_large_image' : 'summary', title, description, images: poster ? [poster] : undefined },
    };
  } catch {
    return {};
  }
}

export default function Page() {
  return <StageApp />;
}
