import React, { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { AuthContext } from '../context/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PulseLoader } from 'react-spinners';

const AdminPage = () => {
  const { user } = useContext(AuthContext);
  const [users, setUsers] = useState([]);
  const [analyses, setAnalyses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeAnalysis, setActiveAnalysis] = useState(null);
  const [editFeedback, setEditFeedback] = useState('');

  const authConfig = {
    headers: {
      Authorization: `Bearer ${user?.token}`,
    },
  };

  const loadAdminData = async () => {
    try {
      setLoading(true);
      const [usersRes, analysesRes] = await Promise.all([
        axios.get(`${import.meta.env.VITE_API_URL}/api/admin/users`, authConfig),
        axios.get(`${import.meta.env.VITE_API_URL}/api/admin/analyses`, authConfig),
      ]);
      setUsers(usersRes.data);
      setAnalyses(analysesRes.data);
    } catch (err) {
      setError('Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadAdminData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Delete this user and all their analyses?')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL}/api/admin/users/${userId}`, authConfig);
      setUsers((current) => current.filter((item) => item._id !== userId));
      setAnalyses((current) => current.filter((item) => item.user?._id !== userId));
    } catch (err) {
      setError('Failed to delete user.');
    }
  };

  const handleDeleteAnalysis = async (analysisId) => {
    if (!window.confirm('Remove this analysis and notify the user?')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL}/api/admin/analyses/${analysisId}`, authConfig);
      setAnalyses((current) => current.filter((item) => item._id !== analysisId));
      if (activeAnalysis === analysisId) {
        setActiveAnalysis(null);
        setEditFeedback('');
      }
    } catch (err) {
      setError('Failed to delete analysis.');
    }
  };

  const handleEditAnalysis = (analysis) => {
    setActiveAnalysis(analysis._id);
    setEditFeedback((analysis.visualFeedback || []).join('\n'));
  };

  const handleSaveFeedback = async () => {
    if (!activeAnalysis) return;
    try {
      const visualFeedback = editFeedback.split('\n').map((item) => item.trim()).filter(Boolean);
      const { data } = await axios.patch(
        `${import.meta.env.VITE_API_URL}/api/admin/analyses/${activeAnalysis}`,
        { visualFeedback },
        authConfig
      );
      setAnalyses((current) => current.map((item) => (item._id === data._id ? data : item)));
      setActiveAnalysis(null);
      setEditFeedback('');
    } catch (err) {
      setError('Unable to save changes.');
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <PulseLoader color="hsl(var(--foreground))" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 text-foreground">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Admin Dashboard</h1>
        <p className="text-muted-foreground">Manage users, review photo analyses, and update feedback content.</p>
      </div>

      {error && <div className="mb-6 rounded-lg border border-destructive bg-destructive/10 p-4 text-destructive">{error}</div>}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>User accounts</CardTitle>
            <CardDescription>Delete normal users and their associated histories.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {users.length === 0 ? (
              <p className="text-muted-foreground">No users found.</p>
            ) : (
              <div className="space-y-4">
                {users.map((account) => (
                  <div key={account._id} className="rounded-xl border border-border p-4 bg-background/80">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-semibold">{account.name || account.email}</p>
                        <p className="text-sm text-muted-foreground">{account.email}</p>
                        <p className="text-sm text-muted-foreground">Role: {account.role}</p>
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        <Button variant="destructive" size="sm" onClick={() => handleDeleteUser(account._id)} disabled={account._id === user._id}>
                          Delete user
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Photo analyses</CardTitle>
            <CardDescription>Review, delete, or edit saved analysis results.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {analyses.length === 0 ? (
              <p className="text-muted-foreground">No analyses available.</p>
            ) : (
              <div className="space-y-4">
                {analyses.map((analysis) => (
                  <div key={analysis._id} className="rounded-xl border border-border p-4 bg-background/80">
                    <div className="grid gap-4 md:grid-cols-[160px_minmax(0,1fr)]">
                      <img
                        src={`data:image/jpeg;base64,${analysis.image}`}
                        alt="Saved analysis"
                        className="h-40 w-full rounded-xl object-cover"
                      />
                      <div className="space-y-3">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <p className="font-semibold">{analysis.user?.name || analysis.user?.email || 'Unknown user'}</p>
                            <p className="text-sm text-muted-foreground">{analysis.user?.email || ''}</p>
                            <p className="text-sm text-muted-foreground">{new Date(analysis.createdAt).toLocaleString()}</p>
                          </div>
                          <div className="flex gap-2 flex-wrap">
                            <Button variant="destructive" size="sm" onClick={() => handleDeleteAnalysis(analysis._id)}>
                              Remove photo
                            </Button>
                            <Button size="sm" onClick={() => handleEditAnalysis(analysis)}>
                              Edit feedback
                            </Button>
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-700/30 bg-slate-950/60 p-3">
                          <p className="text-sm font-semibold mb-2">Visual feedback</p>
                          {analysis.visualFeedback?.length > 0 ? (
                            <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                              {analysis.visualFeedback.map((item, index) => (
                                <li key={index}>{item}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-sm text-muted-foreground">No visual feedback recorded.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {activeAnalysis && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Edit Visual Feedback</CardTitle>
            <CardDescription>Update the feedback lines for the selected analysis.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">Enter one feedback item per line.</p>
            <textarea
              className="min-h-[180px] w-full rounded-xl border border-input bg-background p-4 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              value={editFeedback}
              onChange={(e) => setEditFeedback(e.target.value)}
            />
            <div className="flex flex-wrap gap-3">
              <Button onClick={handleSaveFeedback}>Save changes</Button>
              <Button variant="outline" onClick={() => { setActiveAnalysis(null); setEditFeedback(''); }}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default AdminPage;
