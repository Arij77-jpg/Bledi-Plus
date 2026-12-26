/**
 * Multi-Tenant Municipal Admin Governance Console (`app/admin/index.tsx`)
 * Guarded strictly by `app/admin/_layout.tsx` (Custom Claim `role === 'admin'`).
 *
 * Regional Isolation & Zero-Trust Features:
 * - Scoped strictly to the administrator's `assignedRegion` (Délégation / Mo3tamdiya).
 * - Super-Admins (`isSuperAdmin: true` or `assignedRegion === 'ALL'`) can view and filter across all regions.
 * - Live real-time incoming report listener triggers local audio & banner notifications (`scheduleLocalIncidentAlert`).
 * - Enforces client-side & server-side regional authority checks before triage, assignment, or deletion.
 */

import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import {
  deleteReport,
  subscribeToReports,
  updateReportTriage,
} from '../../src/services/reports';
import {
  registerForPushNotificationsAsync,
  scheduleLocalIncidentAlert,
  subscribeToUnreadCount,
} from '../../src/services/notificationService';
import { subscribeToStaffMembers } from '../../src/services/adminProvisioning';
import { NotificationsModal } from '../../src/components/NotificationsModal';
import { CivicReport, ReportPriority, StaffMember } from '../../src/types/report';
import {
  Radius,
  Spacing,
  Typography,
  Elevation,
} from '../../src/constants/theme';
import { StatusBadge } from '../../src/components/StatusBadge';
import {
  SUPPORTED_REGIONS,
  SUPER_ADMIN_REGION,
  hasRegionalAuthority,
} from '../../src/utils/regionMapper';
import { triggerLightHaptic, triggerSuccessHaptic, triggerWarningHaptic } from '../../src/utils/haptics';
import { getSafeErrorMessage } from '../../src/utils/errors';

const PRIORITIES: ReportPriority[] = ['low', 'medium', 'high', 'critical'];

export default function AdminConsoleScreen() {
  const router = useRouter();
  const { user, userProfile, assignedRegion, isSuperAdmin, isDemoMode, switchDemoRegion, logout } = useAuth();
  const { colors, hairlineBorder } = useTheme();

  const handleLogout = async () => {
    triggerLightHaptic();
    await logout();
    router.replace('/(auth)/login');
  };

  // Regional filter state: defaults to admin's assigned region, or 'ALL' if Super-Admin
  const [selectedRegionFilter, setSelectedRegionFilter] = useState<string>(
    isSuperAdmin ? SUPER_ADMIN_REGION : assignedRegion || 'Sousse Médina'
  );

  const [reports, setReports] = useState<CivicReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(0);
  const [showNotifModal, setShowNotifModal] = useState<boolean>(false);

  // Employee assignment
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [assignTarget, setAssignTarget] = useState<CivicReport | null>(null);
  const [assigningUid, setAssigningUid] = useState<string | null>(null);

  // Track initial report IDs to alert ONLY on newly created incoming reports
  const initialLoadCompletedRef = useRef(false);
  const knownReportIdsRef = useRef<Set<string>>(new Set());

  // Listen to unread notifications count
  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeToUnreadCount(user.uid, (count) => {
      setUnreadNotifCount(count);
    });
    return () => unsub();
  }, [user?.uid]);

  // Load the real employees an admin can assign to a report
  useEffect(() => {
    const unsub = subscribeToStaffMembers(setStaff, (err) => {
      Alert.alert('Could Not Load Employees', getSafeErrorMessage(err));
    });
    return () => unsub();
  }, []);

  // Keep filter synced if assignedRegion changes in context
  useEffect(() => {
    if (!isSuperAdmin && assignedRegion) {
      setSelectedRegionFilter(assignedRegion);
    }
  }, [assignedRegion, isSuperAdmin]);

  // Register for push notifications on mount
  useEffect(() => {
    if (user?.uid) {
      registerForPushNotificationsAsync(user.uid);
    }
  }, [user?.uid]);

  // Subscribe to real-time reports matching regional scope
  useEffect(() => {
    setLoading(true);
    const filterOption = selectedRegionFilter === SUPER_ADMIN_REGION ? undefined : selectedRegionFilter;

    const unsub = subscribeToReports(
      { region: filterOption },
      (list) => {
        // Detect newly incoming pending reports in this jurisdiction for audio/banner alert
        if (initialLoadCompletedRef.current) {
          list.forEach((rep) => {
            if (
              !knownReportIdsRef.current.has(rep.id) &&
              rep.status === 'pending' &&
              hasRegionalAuthority(assignedRegion || selectedRegionFilter, rep.region)
            ) {
              scheduleLocalIncidentAlert(rep);
            }
          });
        }

        // Update known IDs
        knownReportIdsRef.current = new Set(list.map((r) => r.id));
        initialLoadCompletedRef.current = true;

        setReports(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        Alert.alert('Access Error', getSafeErrorMessage(err));
      }
    );

    return () => unsub();
  }, [selectedRegionFilter, assignedRegion]);

  const effectiveAdminRegion = assignedRegion || (isSuperAdmin ? SUPER_ADMIN_REGION : 'Sousse Médina');

  const handleCyclePriority = async (report: CivicReport) => {
    if (!hasRegionalAuthority(effectiveAdminRegion, report.region)) {
      triggerWarningHaptic();
      Alert.alert(
        'Action Not Allowed',
        `This report belongs to the district of ${report.region}. You can only manage ${effectiveAdminRegion}.`
      );
      return;
    }

    triggerLightHaptic();
    const currentIdx = PRIORITIES.indexOf(report.priority || 'medium');
    const nextPriority = PRIORITIES[(currentIdx + 1) % PRIORITIES.length];
    try {
      await updateReportTriage({ reportId: report.id, priority: nextPriority });
      triggerSuccessHaptic();
    } catch (err) {
      Alert.alert('Update Denied', getSafeErrorMessage(err));
    }
  };

  const handleOpenAssign = (report: CivicReport) => {
    if (!hasRegionalAuthority(effectiveAdminRegion, report.region)) {
      triggerWarningHaptic();
      Alert.alert(
        'Action Not Allowed',
        `This report belongs to the district of ${report.region}.`
      );
      return;
    }

    triggerLightHaptic();
    setAssignTarget(report);
  };

  // Only active employees who work in the district of the report
  const assignableStaff = useMemo(
    () =>
      assignTarget
        ? staff.filter((s) => s.isActive && hasRegionalAuthority(s.assignedRegion, assignTarget.region))
        : [],
    [staff, assignTarget]
  );

  const handleAssignEmployee = async (employee: StaffMember) => {
    if (!assignTarget) return;
    setAssigningUid(employee.uid);
    try {
      await updateReportTriage({
        reportId: assignTarget.id,
        assignedTo: employee.uid,
        assignedToName: employee.displayName,
      });
      triggerSuccessHaptic();
      setAssignTarget(null);
    } catch (err) {
      Alert.alert('Assignment Denied', getSafeErrorMessage(err));
    } finally {
      setAssigningUid(null);
    }
  };

  const handleDelete = (report: CivicReport) => {
    if (!hasRegionalAuthority(effectiveAdminRegion, report.region)) {
      triggerWarningHaptic();
      Alert.alert(
        'Deletion Not Allowed',
        `You are not an administrator of the district of ${report.region}.`
      );
      return;
    }

    triggerWarningHaptic();
    Alert.alert(
      'Moderate & Delete',
      'Open the moderation screen to give a reason and delete this report?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open Moderation',
          style: 'destructive',
          onPress: () => router.push({ pathname: '/admin/edit-report', params: { id: report.id } }),
        },
      ]
    );
  };

  const handleSwitchDemoRegion = async (newRegion: string) => {
    triggerLightHaptic();
    setSelectedRegionFilter(newRegion);
    if (isDemoMode && switchDemoRegion) {
      await switchDemoRegion(newRegion);
    }
  };

  const currentArabicName = useMemo(() => {
    return SUPPORTED_REGIONS.find((r) => r.name === selectedRegionFilter)?.arabicName || '';
  }, [selectedRegionFilter]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* 1. REGIONAL WORKSPACE HEADER BANNER */}
      <View
        style={[
          styles.workspaceBanner,
          { backgroundColor: colors.headerBg, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.workspaceTopRow}>
          <View style={[styles.govBadge, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="shield-checkmark" size={15} color={colors.accent} />
            <Text style={[styles.govBadgeText, { color: colors.accent }]}>
              {isSuperAdmin || assignedRegion === 'ALL'
                ? 'SUPER-ADMIN'
                : `ADMIN: ${(userProfile?.displayName || 'Bledi+').split(' ')[0].toUpperCase()}`}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setShowNotifModal(true)}
              style={[styles.navActionBtn, { backgroundColor: colors.surfaceSubtle }]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons name="notifications-outline" size={13} color={colors.text} />
                <Text style={[styles.navActionText, { color: colors.text }]}>Alerts</Text>
                {unreadNotifCount > 0 && (
                  <View style={[styles.miniBadge, { backgroundColor: colors.danger }]}>
                    <Text style={styles.miniBadgeText}>
                      {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push('/admin/manage-staff')}
              style={[styles.navActionBtn, { backgroundColor: colors.accentSoft }]}
            >
              <Feather name="users" size={12} color={colors.accent} />
              <Text style={[styles.navActionText, { color: colors.accent, fontWeight: '700' }]}>Staff</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => router.push('/(tabs)')}
              style={[styles.navActionBtn, { backgroundColor: colors.surfaceSubtle }]}
            >
              <Feather name="eye" size={12} color={colors.primary} />
              <Text style={[styles.navActionText, { color: colors.primary }]}>Citizen Feed</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleLogout}
              style={[styles.navActionBtn, { backgroundColor: colors.dangerSoft }]}
            >
              <Feather name="log-out" size={12} color={colors.danger} />
              <Text style={[styles.navActionText, { color: colors.danger }]}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={[styles.workspaceTitle, { color: colors.text }]}>
          {selectedRegionFilter === SUPER_ADMIN_REGION
            ? 'All Municipal Districts'
            : `District of ${selectedRegionFilter}`}
        </Text>
        {currentArabicName ? (
          <Text style={[styles.workspaceSubtitle, { color: colors.textMuted }]}>
            معتمدية {currentArabicName}
          </Text>
        ) : (
          <Text style={[styles.workspaceSubtitle, { color: colors.textMuted }]}>
            Reports are separated by district
          </Text>
        )}

        {/* 2. REGIONAL SWITCHER CHIPS (Available for Super-Admin or in Demo Mode) */}
        {(isSuperAdmin || isDemoMode) && (
          <View style={styles.regionSelectorSection}>
            <Text style={[styles.selectorLabel, { color: colors.textMuted }]}>
              {isDemoMode ? 'Demo mode (change district):' : 'Filter by district:'}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsScroll}
            >
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => handleSwitchDemoRegion(SUPER_ADMIN_REGION)}
                style={[
                  styles.regionChip,
                  { backgroundColor: colors.card, borderColor: colors.border },
                  selectedRegionFilter === SUPER_ADMIN_REGION && {
                    backgroundColor: colors.primary,
                    borderColor: colors.primary,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.regionChipText,
                    { color: colors.text },
                    selectedRegionFilter === SUPER_ADMIN_REGION && { color: colors.primaryTextOn, fontWeight: '700' },
                  ]}
                >
                  All
                </Text>
              </TouchableOpacity>

              {SUPPORTED_REGIONS.map((reg) => {
                const isSelected = selectedRegionFilter === reg.name;
                return (
                  <TouchableOpacity
                    key={reg.id}
                    activeOpacity={0.8}
                    onPress={() => handleSwitchDemoRegion(reg.name)}
                    style={[
                      styles.regionChip,
                      { backgroundColor: colors.card, borderColor: colors.border },
                      isSelected && {
                        backgroundColor: colors.primary,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.regionChipText,
                        { color: colors.text },
                        isSelected && { color: colors.primaryTextOn, fontWeight: '700' },
                      ]}
                    >
                      {reg.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>

      {/* 3. REPORT INCIDENTS LIST */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textMuted }]}>
            Loading reports...
          </Text>
        </View>
      ) : reports.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="checkmark-done-circle-outline" size={56} color={colors.emerald} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>No Reports</Text>
          <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
            {selectedRegionFilter === SUPER_ADMIN_REGION ? 'There are no reports yet.' : `There are no reports in ${selectedRegionFilter}.`}
          </Text>
        </View>
      ) : (
        <FlatList
          data={reports}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={[styles.card, { backgroundColor: colors.card }, hairlineBorder]}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.push(`/report/${item.id}`)}
              >
                <View style={styles.topRow}>
                  <StatusBadge status={item.status} size="sm" />
                  <View style={[styles.regionBadge, { backgroundColor: colors.surfaceSubtle }]}>
                    <Ionicons name="location-sharp" size={11} color={colors.accent} />
                    <Text style={[styles.regionBadgeText, { color: colors.accent }]}>
                      {item.region || 'Sousse Médina'}
                    </Text>
                  </View>
                  <View style={[styles.priorityChip, { backgroundColor: colors.surfaceSubtle }]}>
                    <Text style={[styles.priorityText, { color: colors.primary }]}>
                      {(item.priority || 'medium').toUpperCase()}
                    </Text>
                  </View>
                  <Text style={[styles.votesText, { color: colors.textMuted }]}>
                    {item.upvotesCount || 0} votes
                  </Text>
                </View>

                <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={2}>
                  {item.title}
                </Text>

                <View style={styles.metaRow}>
                  <Feather name="map-pin" size={11} color={colors.textMuted} />
                  <Text style={[styles.addressText, { color: colors.textMuted }]} numberOfLines={1}>
                    {item.location?.address}
                  </Text>
                </View>

                <Text style={[styles.assigneeText, { color: colors.textMuted }]}>
                  Assigned to: {item.assignedToName || 'Nobody yet'}
                </Text>
              </TouchableOpacity>

              <View style={[styles.adminActions, { borderTopColor: colors.border }]}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  style={[styles.actionBtn, { backgroundColor: colors.surfaceSubtle }]}
                  onPress={() => router.push({ pathname: '/admin/edit-report', params: { id: item.id } })}
                >
                  <Feather name="edit-3" size={13} color={colors.primary} />
                  <Text style={[styles.actionText, { color: colors.primary }]}>Edit</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={[styles.actionBtn, { backgroundColor: colors.surfaceSubtle }]}
                  onPress={() => handleCyclePriority(item)}
                >
                  <Feather name="sliders" size={13} color={colors.primary} />
                  <Text style={[styles.actionText, { color: colors.primary }]}>Priority</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={[styles.actionBtn, { backgroundColor: colors.surfaceSubtle }]}
                  onPress={() => handleOpenAssign(item)}
                >
                  <Feather name="user-check" size={13} color={colors.accent} />
                  <Text style={[styles.actionText, { color: colors.accent }]}>Assign</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  style={[styles.actionBtn, { backgroundColor: colors.dangerSoft }]}
                  onPress={() => handleDelete(item)}
                >
                  <Feather name="trash-2" size={13} color={colors.danger} />
                  <Text style={[styles.actionText, { color: colors.danger }]}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}

      {/* EMPLOYEE PICKER */}
      <Modal
        visible={assignTarget !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setAssignTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Assign an Employee</Text>
              <TouchableOpacity
                accessibilityLabel="Close"
                onPress={() => setAssignTarget(null)}
                hitSlop={10}
              >
                <Feather name="x" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.modalSubtitle, { color: colors.textMuted }]} numberOfLines={2}>
              {assignTarget?.title}
            </Text>

            {assignableStaff.length === 0 ? (
              <View style={styles.assignEmpty}>
                <Text style={{ color: colors.textMuted, textAlign: 'center' }}>
                  No active employee in {assignTarget?.region || 'this district'}.
                </Text>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => {
                    setAssignTarget(null);
                    router.push('/admin/manage-staff');
                  }}
                  style={[styles.assignManageBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={{ color: colors.primaryTextOn, fontWeight: '700' }}>Manage Staff</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 360 }}>
                {assignableStaff.map((employee) => (
                  <TouchableOpacity
                    key={employee.uid}
                    activeOpacity={0.7}
                    disabled={assigningUid !== null}
                    onPress={() => handleAssignEmployee(employee)}
                    style={[styles.employeeRow, { borderBottomColor: colors.border }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.employeeName, { color: colors.text }]}>
                        {employee.displayName}
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 12 }}>{employee.email}</Text>
                    </View>
                    {assigningUid === employee.uid ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : assignTarget?.assignedTo === employee.uid ? (
                      <Feather name="check" size={18} color={colors.primary} />
                    ) : null}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      <NotificationsModal
        visible={showNotifModal}
        onClose={() => setShowNotifModal(false)}
        userId={user?.uid}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    padding: Spacing.lg,
    paddingBottom: 36,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  modalSubtitle: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: Spacing.md,
  },
  employeeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  employeeName: {
    fontSize: 15,
    fontWeight: '600',
  },
  assignEmpty: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    gap: 16,
  },
  assignManageBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: Radius.pill,
  },
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  loadingText: {
    ...Typography.micro,
    marginTop: 8,
  },
  emptyTitle: {
    ...Typography.sectionHeader,
    marginTop: 12,
  },
  emptySubtitle: {
    ...Typography.body,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 280,
  },
  workspaceBanner: {
    padding: Spacing.base,
    borderBottomWidth: 1,
  },
  workspaceTopRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  govBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    gap: 5,
  },
  govBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  workspaceTitle: {
    ...Typography.sectionHeader,
    fontSize: 18,
  },
  workspaceSubtitle: {
    ...Typography.micro,
    fontSize: 12.5,
    marginTop: 2,
  },
  regionSelectorSection: {
    marginTop: Spacing.md,
  },
  selectorLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 6,
  },
  chipsScroll: {
    gap: 6,
    paddingBottom: 2,
  },
  regionChip: {
    paddingHorizontal: 12,
    paddingVertical: 5.5,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  regionChipText: {
    fontSize: 12,
    fontWeight: '500',
  },
  list: {
    padding: Spacing.base,
    gap: Spacing.md,
    paddingBottom: 40,
  },
  card: {
    borderRadius: Radius.card,
    padding: Spacing.md + 2,
    ...Elevation.ambient,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 6,
  },
  regionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: Radius.pill,
    gap: 3,
  },
  regionBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  priorityChip: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: Radius.pill,
  },
  priorityText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  votesText: {
    ...Typography.micro,
    marginLeft: 'auto',
  },
  cardTitle: {
    ...Typography.cardTitle,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  addressText: {
    ...Typography.micro,
    flex: 1,
  },
  assigneeText: {
    ...Typography.micro,
    marginTop: 3,
  },
  adminActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: Spacing.xs,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: Radius.input,
    gap: 5,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  navActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    gap: 4,
  },
  navActionText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  miniBadge: {
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: Radius.pill,
    minWidth: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
});
