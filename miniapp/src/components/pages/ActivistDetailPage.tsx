'use client';

import { useState, useEffect, useCallback } from 'react';
import { useNavigation } from '@/contexts/NavigationContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table } from '@/components/ui/table';
import {
  ArrowLeft,
  Edit,
  User,
  MapPin,
  Phone,
  Mail,
  Calendar,
  Briefcase,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';

interface ActivistDetailPageProps {
  activistId: number;
}

interface Activist {
  id: number;
  full_name: string;
  phone?: string;
  email?: string;
  birth_date?: string;
  region_name?: string;
  city_name?: string;
  status: string;
  position?: string;
  join_date?: string;
  notes?: string;
  created_by_name?: string;
  created_at: string;
}

interface Participation {
  id: number;
  campaign_id: number;
  campaign_title: string;
  role: string;
  added_at: string;
  added_by_name?: string;
}

export default function ActivistDetailPage({ activistId }: ActivistDetailPageProps) {
  const { navigate } = useNavigation();
  const [activist, setActivist] = useState<Activist | null>(null);
  const [participations, setParticipations] = useState<Participation[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const res = await fetch(`/api/activists/${activistId}`);
      if (res.ok) {
        const data = await res.json();
        setActivist(data.activist);
      } else {
        toast.error('Failed to load activist details');
        navigate({ page: 'activists' });
      }

      // Load campaign participations
      // Note: We'll need to create an endpoint for this or query through campaigns
      // For now, leaving as empty array
      setParticipations([]);
    } catch (error) {
      console.error('Error loading activist:', error);
      toast.error('Failed to load activist details');
    } finally {
      setLoading(false);
    }
  }, [activistId, navigate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const formatDate = (dateStr: string | undefined) => {
    if (!dateStr) return '';
    try {
      return new Date(dateStr).toLocaleDateString();
    } catch {
      return '';
    }
  };

  const formatDateTime = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleString();
    } catch {
      return '';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (!activist) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-lg">Activist not found</div>
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive'> = {
      active: 'default',
      inactive: 'secondary',
      archived: 'destructive',
    };
    return <Badge variant={variants[status] || 'default'}>{status}</Badge>;
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Button variant="outline" onClick={() => navigate({ page: 'activists' })}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Activists
          </Button>
        </div>

        {/* Activist Info Card */}
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center">
                  <User className="w-8 h-8 text-blue-600" />
                </div>
                <div>
                  <CardTitle className="text-2xl">{activist.full_name}</CardTitle>
                  <div className="flex items-center gap-2 mt-1">
                    {getStatusBadge(activist.status)}
                    {activist.position && (
                      <span className="text-sm text-gray-600">{activist.position}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Contact Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activist.phone && (
                <div className="flex items-center gap-3">
                  <Phone className="w-5 h-5 text-gray-400" />
                  <div>
                    <div className="text-sm text-gray-500">Phone</div>
                    <div className="font-medium">{activist.phone}</div>
                  </div>
                </div>
              )}

              {activist.email && (
                <div className="flex items-center gap-3">
                  <Mail className="w-5 h-5 text-gray-400" />
                  <div>
                    <div className="text-sm text-gray-500">Email</div>
                    <div className="font-medium">{activist.email}</div>
                  </div>
                </div>
              )}

              {activist.city_name && (
                <div className="flex items-center gap-3">
                  <MapPin className="w-5 h-5 text-gray-400" />
                  <div>
                    <div className="text-sm text-gray-500">City</div>
                    <div className="font-medium">
                      {activist.city_name}
                      {activist.region_name && `, ${activist.region_name}`}
                    </div>
                  </div>
                </div>
              )}

              {activist.birth_date && (
                <div className="flex items-center gap-3">
                  <Calendar className="w-5 h-5 text-gray-400" />
                  <div>
                    <div className="text-sm text-gray-500">Birth Date</div>
                    <div className="font-medium">{formatDate(activist.birth_date)}</div>
                  </div>
                </div>
              )}

              {activist.join_date && (
                <div className="flex items-center gap-3">
                  <Briefcase className="w-5 h-5 text-gray-400" />
                  <div>
                    <div className="text-sm text-gray-500">Join Date</div>
                    <div className="font-medium">{formatDate(activist.join_date)}</div>
                  </div>
                </div>
              )}
            </div>

            {/* Notes */}
            {activist.notes && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="w-5 h-5 text-gray-400" />
                  <span className="text-sm font-medium text-gray-500">Notes</span>
                </div>
                <div className="p-4 bg-gray-50 rounded-lg text-sm">{activist.notes}</div>
              </div>
            )}

            {/* Metadata */}
            <div className="pt-4 border-t text-sm text-gray-500">
              <div>Created by: {activist.created_by_name || 'Unknown'}</div>
              <div>Created at: {formatDateTime(activist.created_at)}</div>
            </div>
          </CardContent>
        </Card>

        {/* Campaign Participations */}
        <Card>
          <CardHeader>
            <CardTitle>Campaign Participations</CardTitle>
          </CardHeader>
          <CardContent>
            {participations.length === 0 ? (
              <div className="text-center py-8 text-gray-500">No campaign participations yet</div>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Role</th>
                    <th>Added By</th>
                    <th>Date Added</th>
                  </tr>
                </thead>
                <tbody>
                  {participations.map((participation) => (
                    <tr key={participation.id}>
                      <td className="font-medium">{participation.campaign_title}</td>
                      <td>{participation.role}</td>
                      <td>{participation.added_by_name || '-'}</td>
                      <td>{formatDate(participation.added_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
