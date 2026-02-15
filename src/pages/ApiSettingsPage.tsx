import { useState, useCallback } from 'react';
import { Link } from 'react-router';
import { useToast } from '../components/ui/Toast/Toast.tsx';
import { getChannels, setChannels, type Channel } from '../api/client.ts';
import styles from './ApiSettingsPage.module.css';

export default function ApiSettingsPage() {
  const { showToast } = useToast();
  const [channels, setChannelsState] = useState<Channel[]>(() => getChannels());
  const [newLabel, setNewLabel] = useState('');
  const [newId, setNewId] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editId, setEditId] = useState('');

  const handleAddChannel = useCallback(() => {
    if (!newId.trim()) {
      showToast('Channel IDを入力してください', 'error');
      return;
    }
    if (channels.some(ch => ch.id === newId.trim())) {
      showToast('このChannel IDは既に登録されています', 'error');
      return;
    }
    const newChannel: Channel = {
      id: newId.trim(),
      label: newLabel.trim() || newId.trim(),
    };
    const updated = [...channels, newChannel];
    setChannelsState(updated);
    setChannels(updated);
    setNewLabel('');
    setNewId('');
    showToast('チャンネルを追加しました。ページをリロードして反映してください。');
  }, [channels, newId, newLabel, showToast]);

  const handleDeleteChannel = useCallback((index: number) => {
    const updated = channels.filter((_, i) => i !== index);
    setChannelsState(updated);
    setChannels(updated);
    showToast('チャンネルを削除しました。ページをリロードして反映してください。');
  }, [channels, showToast]);

  const handleStartEdit = useCallback((index: number) => {
    setEditingIndex(index);
    setEditLabel(channels[index].label);
    setEditId(channels[index].id);
  }, [channels]);

  const handleSaveEdit = useCallback(() => {
    if (editingIndex === null) return;
    if (!editId.trim()) {
      showToast('Channel IDを入力してください', 'error');
      return;
    }
    const isDuplicate = channels.some((ch, i) => i !== editingIndex && ch.id === editId.trim());
    if (isDuplicate) {
      showToast('このChannel IDは既に登録されています', 'error');
      return;
    }
    const updated = channels.map((ch, i) =>
      i === editingIndex
        ? { id: editId.trim(), label: editLabel.trim() || editId.trim() }
        : ch
    );
    setChannelsState(updated);
    setChannels(updated);
    setEditingIndex(null);
    showToast('チャンネルを更新しました。ページをリロードして反映してください。');
  }, [editingIndex, editId, editLabel, channels, showToast]);

  const handleCancelEdit = useCallback(() => {
    setEditingIndex(null);
  }, []);

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <Link to="/" className={styles.backBtn}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <h1 className={styles.title}>設定</h1>
      </div>

      <p className={styles.description}>
        タスクを監視するチャンネルを管理します。登録されたすべてのチャンネルが監視対象となります。
      </p>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>登録済みチャンネル</h2>

        {channels.length === 0 ? (
          <p className={styles.emptyMessage}>チャンネルが登録されていません</p>
        ) : (
          <div className={styles.channelList}>
            {channels.map((channel, index) => (
              <div
                key={channel.id}
                className={styles.channelItem}
              >
                {editingIndex === index ? (
                  <div className={styles.editForm}>
                    <input
                      type="text"
                      className={styles.input}
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      placeholder="ラベル（例: 個人LINE）"
                    />
                    <input
                      type="text"
                      className={styles.input}
                      value={editId}
                      onChange={(e) => setEditId(e.target.value)}
                      placeholder="Channel ID"
                    />
                    <div className={styles.editActions}>
                      <button className={styles.saveEditBtn} onClick={handleSaveEdit}>保存</button>
                      <button className={styles.cancelEditBtn} onClick={handleCancelEdit}>キャンセル</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className={styles.channelInfo}>
                      <span className={styles.channelLabel}>{channel.label}</span>
                      <span className={styles.channelId}>{channel.id}</span>
                    </div>
                    <div className={styles.channelActions}>
                      <button
                        className={styles.editBtn}
                        onClick={() => handleStartEdit(index)}
                        title="編集"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                      <button
                        className={styles.deleteBtn}
                        onClick={() => handleDeleteChannel(index)}
                        title="削除"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>新しいチャンネルを追加</h2>
        <div className={styles.addForm}>
          <div className={styles.field}>
            <label className={styles.label}>ラベル（任意）</label>
            <input
              type="text"
              className={styles.input}
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="例: 個人LINE、Slackチーム"
            />
            <div className={styles.hint}>チャンネルを識別しやすい名前をつけてください</div>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Channel ID</label>
            <input
              type="text"
              className={styles.input}
              value={newId}
              onChange={(e) => setNewId(e.target.value)}
              placeholder="例: U1234567890（LINE）/ slack_C01234567（Slack）"
            />
            <div className={styles.hint}>
              LINE/Slack Botにメッセージを送ると、返信にChannel IDが表示されます
            </div>
          </div>
          <button className={styles.addBtn} onClick={handleAddChannel}>
            チャンネルを追加
          </button>
        </div>
      </div>

      <div className={styles.infoBox}>
        <h3>Channel IDの確認方法</h3>
        <p>
          <strong>LINE:</strong> LINE Botにメッセージを送信すると、返信の最後に <code>[Channel ID: Uxxxx...]</code> が表示されます。
          このIDをコピーして上の入力欄に貼り付けてください。
        </p>
        <p>
          <strong>Slack:</strong> Slackチャンネルでメッセージを送信すると、Botがスレッドで <code>[Channel ID: slack_Cxxxx...]</code> と返信します。
          または、Slackのチャンネル名を右クリック →「チャンネル詳細を表示」の最下部にあるチャンネルIDに <code>slack_</code> を付けて入力してください。
        </p>
      </div>
    </div>
  );
}
