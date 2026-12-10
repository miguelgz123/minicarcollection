import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SubmitButton } from '@/components/client';
import { Comments, CommunityFlash, PostCard } from '@/components/Comunidad';
import { currentUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';
import { commentsOf, getPost } from '@/lib/posts';
import { isBlocked, isFollowing } from '@/lib/social';
import { toggleFollow } from '@/app/social-actions';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await i18n();
  const p = getPost(Number((await params).id));
  return p ? { title: t('Publicación de @{name}', { name: p.author }) } : { title: t('Publicación no encontrada') };
}

/** Una publicación de la comunidad con sus comentarios. */
export default async function PostPage({ params, searchParams }: Props) {
  const id = Number((await params).id);
  const user = await currentUser();
  const post = getPost(id, user?.id);
  if (!post) notFound();
  const sp = flat(await searchParams);
  const { t } = await i18n();
  const self = `/novedades/${post.id}`;
  const mine = user?.id === post.user_id;
  const following = !!user && !mine && isFollowing(user.id, post.user_id);
  return (
    <>
      <p className="cm-back"><Link href="/novedades" className="link-arrow">{t('← Novedades')}</Link></p>
      <CommunityFlash ok={sp.ok} error={sp.error} />
      <PostCard p={post} viewerId={user?.id} back={self} detail />
      {user && !mine && (
        <form action={toggleFollow} className="row cm-follow">
          <input type="hidden" name="user" value={post.user_id} />
          <input type="hidden" name="back" value={self} />
          <SubmitButton className={following ? 'btn sm ghost' : 'btn sm'}>{following ? t('✓ Siguiendo') : t('Seguir a @{name}', { name: post.author })}</SubmitButton>
        </form>
      )}
      <Comments post={post} comments={commentsOf(post.id, user?.id)} viewerId={user?.id} blocked={!!user && isBlocked(post.user_id, user.id)} />
    </>
  );
}
