import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, Lock, Pencil, Trash2, User, Users } from 'lucide-react-native';
import { PixelRefreshBanner } from '@/src/components/DotLoader';
import { ScreenHeader } from '@/src/components/ScreenHeader';
import { VoteBar } from '@/src/components/VoteBar';
import {
  castEvidenceVote,
  fetchHabitChangeNotices,
  fetchPhotosFeed,
  type FeedItem,
  type HabitChangeNotice,
} from '@/src/services/evidenceService';
import { useAppStore } from '@/src/store/useAppStore';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';
import { formatRelativeTime } from '@/src/utils/dates';

type FeedFilter = 'all' | 'votable' | 'private';

const FILTERS: { id: FeedFilter; label: string }[] = [
  { id: 'all', label: 'TODOS' },
  { id: 'votable', label: 'POR VOTAR' },
  { id: 'private', label: 'PRIVADAS' },
];

export default function PhotosScreen() {
  const p = usePalette();
  const session = useAppStore((s) => s.session);

  const [items, setItems] = useState<FeedItem[]>([]);
  const [notices, setNotices] = useState<HabitChangeNotice[]>([]);
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [votingId, setVotingId] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    if (!session?.user) return;
    try {
      const [feed, changeNotices] = await Promise.all([
        fetchPhotosFeed(session.user.id),
        fetchHabitChangeNotices(session.user.id),
      ]);
      setItems(feed);
      setNotices(changeNotices);
    } catch (err) {
      console.warn('Error loading feed:', err);
    }
  }, [session?.user]);

  useFocusEffect(
    useCallback(() => {
      void loadFeed();
    }, [loadFeed])
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadFeed();
    setRefreshing(false);
  }

  async function handleVote(logId: string, vote: 'VALID' | 'REJECT') {
    setVotingId(logId);
    try {
      const res = await castEvidenceVote(logId, vote);
      await loadFeed();
      if (res?.status === 'FAILED') {
        Alert.alert(
          'Evidencia rechazada',
          'Se alcanzó mayoría de votos "Trampa". El hábito pasó a FALLADO y la racha global se reinició a 0.'
        );
      }
    } catch (err) {
      Alert.alert(
        'Error al votar',
        err instanceof Error ? err.message : 'No se pudo registrar tu voto.'
      );
    } finally {
      setVotingId(null);
    }
  }

  type TimelineEntry =
    | { kind: 'photo'; sortAt: number; item: FeedItem }
    | { kind: 'notice'; sortAt: number; notice: HabitChangeNotice };

  const timeline = useMemo<TimelineEntry[]>(() => {
    const photoEntries: TimelineEntry[] = items
      .filter((item) => {
        if (filter === 'all') return true;
        if (filter === 'private') return item.log.habit_scope === 'PRIVATE';
        if (filter === 'votable') {
          return (
            item.log.status === 'COMPLETED' &&
            !item.isMine &&
            item.log.habit_scope !== 'PRIVATE'
          );
        }
        return true;
      })
      .map((item) => ({
        kind: 'photo',
        sortAt: new Date(item.log.completed_at ?? item.log.created_at).getTime(),
        item,
      }));

    const noticeEntries: TimelineEntry[] =
      filter === 'all'
        ? notices.map((notice) => ({
            kind: 'notice',
            sortAt: new Date(notice.createdAt).getTime(),
            notice,
          }))
        : [];

    return [...photoEntries, ...noticeEntries].sort((a, b) => b.sortAt - a.sortAt);
  }, [items, notices, filter]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: p.bgCanvas }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor="transparent"
            colors={['transparent']}
            progressBackgroundColor="transparent"
            progressViewOffset={-160}
          />
        }
      >
        <ScreenHeader title="Fotos" />

        <PixelRefreshBanner visible={refreshing} label="SYNC FEED" />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => setFilter(f.id)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? p.accent : 'transparent',
                    borderColor: active ? p.accent : p.borderHairline,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? p.onAccent : p.textSecondary },
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.feedStack}>
          {timeline.length === 0 ? (
            <View
              style={[
                styles.empty,
                { backgroundColor: p.bgElevated, borderColor: p.borderHairline },
              ]}
            >
              <Camera size={22} color={p.accent} strokeWidth={ICON_STROKE} />
              <Text style={[styles.emptyTitle, { color: p.textPrimary }]}>
                Aún no hay evidencias en esta vista
              </Text>
              <Text style={[styles.emptyBody, { color: p.textSecondary }]}>
                La subida de fotos ocurre siempre en la pestaña Hoy. Aquí verás
                las evidencias de tus grupos, tus hábitos privados y los avisos de cambios.
              </Text>
            </View>
          ) : (
            timeline.map((entry) => {
              if (entry.kind === 'notice') {
                const { notice } = entry;
                const NoticeIcon = notice.isDelete ? Trash2 : Pencil;
                const accent = notice.isDelete ? p.contrastBase : p.accent;
                const bg = notice.isDelete ? p.contrastSoft : p.bgElevated;
                return (
                  <View
                    key={`notice-${notice.id}`}
                    style={[
                      styles.noticeCard,
                      {
                        backgroundColor: bg,
                        borderColor: p.borderHairline,
                        borderLeftColor: accent,
                      },
                    ]}
                  >
                    <View style={styles.noticeHead}>
                      <View style={styles.noticeHeadLeft}>
                        <NoticeIcon size={13} color={accent} strokeWidth={ICON_STROKE} />
                        <Text style={[styles.eyebrow, { color: accent }]}>
                          {notice.isDelete ? 'HÁBITO ELIMINADO' : 'HÁBITO MODIFICADO'}
                          {notice.groupName ? ` · ${notice.groupName.toUpperCase()}` : ''}
                        </Text>
                      </View>
                      <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                        {formatRelativeTime(notice.createdAt)}
                      </Text>
                    </View>
                    <Text style={[styles.noticeTitle, { color: p.textPrimary }]}>
                      {notice.title}
                    </Text>
                    <Text style={[styles.noticeBody, { color: p.textSecondary }]}>
                      {notice.body}
                    </Text>
                  </View>
                );
              }

              const { item } = entry;
              const isPriv = item.log.habit_scope === 'PRIVATE';
              const isPers = item.log.habit_scope === 'PERSONAL';
              const ScopeIcon = isPriv ? Lock : isPers ? User : Users;
              const delayLabel =
                item.log.delay_minutes > 0
                  ? `+${item.log.delay_minutes} MIN`
                  : 'A TIEMPO';
              const srcLabel =
                item.log.proof_source === 'recent_screenshot'
                  ? 'CAPTURA RECIENTE'
                  : 'CÁMARA EN VIVO';

              return (
                <View
                  key={item.log.id}
                  style={[
                    styles.entry,
                    { borderBottomColor: p.borderHairline },
                  ]}
                >
                  <View style={styles.entryHead}>
                    <View style={styles.authorRow}>
                      <View
                        style={[
                          styles.avatar,
                          {
                            backgroundColor: p.bgElevated,
                            borderColor: p.borderStrong,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.avatarText, { color: p.textPrimary }]}
                        >
                          {item.authorName.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.authorName, { color: p.textPrimary }]}
                          numberOfLines={1}
                        >
                          {item.authorName} · {item.habitTitle}
                        </Text>
                        <View style={styles.metaRow}>
                          <ScopeIcon
                            size={11}
                            color={p.textMuted}
                            strokeWidth={ICON_STROKE}
                          />
                          <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                            {isPriv
                              ? 'PRIVADO · SOLO TÚ'
                              : isPers
                              ? item.groupName
                                ? `PERSONAL · ${item.groupName.toUpperCase()}`
                                : 'PERSONAL · AMIGOS'
                              : (item.groupName ?? 'GRUPO').toUpperCase()}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View
                      style={[
                        styles.delayBadge,
                        {
                          backgroundColor:
                            item.log.delay_minutes > 0
                              ? p.contrastSoft
                              : p.accentSoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.eyebrow,
                          {
                            color:
                              item.log.delay_minutes > 0
                                ? p.contrastBase
                                : p.accent,
                          },
                        ]}
                      >
                        {delayLabel}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.mediaBox,
                      {
                        backgroundColor: p.bgElevated,
                        borderColor: p.borderHairline,
                      },
                    ]}
                  >
                    {item.signedPhotoUrl ? (
                      <Image
                        source={{ uri: item.signedPhotoUrl }}
                        style={styles.photo}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.noPhoto}>
                        <Camera
                          size={22}
                          color={p.textMuted}
                          strokeWidth={ICON_STROKE}
                        />
                        <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                          CARGANDO EVIDENCIA
                        </Text>
                      </View>
                    )}
                    <View style={styles.mediaTagWrap}>
                      <View style={styles.mediaTag}>
                        <Text style={styles.mediaTagText}>{srcLabel}</Text>
                      </View>
                    </View>
                  </View>

                  {item.log.caption ? (
                    <Text style={[styles.captionText, { color: p.textPrimary }]}>
                      {item.log.caption}
                    </Text>
                  ) : null}

                  {!item.isMine && !isPriv ? (
                    <VoteBar
                      item={item}
                      busy={votingId === item.log.id}
                      onVote={(id, vote) => void handleVote(id, vote)}
                    />
                  ) : null}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: 32 },
  header: {
    paddingTop: 12,
    paddingBottom: 16,
    borderBottomWidth: 1,
    gap: 4,
  },
  eyebrow: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.7,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansLg,
    letterSpacing: -0.5,
  },
  filterRow: {
    paddingVertical: 14,
    gap: 6,
  },
  filterPill: {
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  filterText: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  feedStack: {
    gap: 16,
  },
  empty: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
    textAlign: 'center',
  },
  emptyBody: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    textAlign: 'center',
    lineHeight: 19,
  },
  entry: {
    paddingBottom: 18,
    borderBottomWidth: 1,
    gap: 10,
  },
  entryHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 99,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: TYPO.family.monoSemi,
    fontSize: TYPO.size.monoMd,
  },
  authorName: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  delayBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
  },
  mediaBox: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  noPhoto: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  mediaTagWrap: {
    position: 'absolute',
    left: 10,
    bottom: 10,
  },
  mediaTag: {
    backgroundColor: 'rgba(9, 9, 13, 0.82)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  mediaTagText: {
    color: '#F4F4F8',
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
  },
  captionText: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 19,
  },
  noticeCard: {
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: 10,
    padding: 14,
    gap: 5,
  },
  noticeHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  noticeHeadLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  noticeTitle: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansSm,
  },
  noticeBody: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 18,
  },
});
