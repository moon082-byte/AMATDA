import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../providers/room_provider.dart';
import '../theme/app_palette.dart';
import '../utils/date_format.dart';
import '../utils/refresh_all.dart';
import '../widgets/calendar_card.dart';
import '../widgets/dashboard_header.dart';
import '../widgets/dashboard_banner.dart';
import '../widgets/dashboard_greeting.dart';
import '../widgets/day_agenda.dart';
import '../widgets/day_routines.dart';
import '../widgets/legacy_import.dart';
import '../widgets/two_pane.dart';
import 'archive_view.dart';
import 'inbox_view.dart';
import 'launch_target.dart';
import 'profile_view.dart';
import 'settings_view.dart';
import 'today_tasks_view.dart';

/// 앱 진입 시 보여주는 메인 화면: 프로필·알림함 헤더, 인사말, 요약 타일, 캘린더, 선택한 날의 일정
class MainDashboardView extends StatefulWidget {
  const MainDashboardView({super.key});

  @override
  State<MainDashboardView> createState() => _MainDashboardViewState();
}

class _MainDashboardViewState extends State<MainDashboardView> {
  DateTime _selectedDay = dateOnly(DateTime.now());

  /// 휴대폰은 새 화면, PC는 오른쪽 칸에 연다
  void _push(Widget page) => openPage(context, page);

  /// PC는 오른쪽 칸의 기본 화면이 이미 오늘 할일이라 그 칸만 되돌린다
  void _openToday() {
    if (!resetDetail(context)) _push(const TodayTasksView());
  }

  @override
  void initState() {
    super.initState();
    // 텔레그램 알림의 [앱에서 보기]로 들어왔으면 해당 항목 화면을 연다
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      openLaunchTarget(context);
      offerLegacyImport(context);
    });
  }

  @override
  Widget build(BuildContext context) {
    final palette = context.palette;
    final provider = context.watch<RoomProvider>();
    final pending = provider.totalPendingCount;
    final markedDates = provider.tasks
        .where((t) => t.dueDate != null)
        .map((t) => t.dueDate!)
        .toList();

    return Scaffold(
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () => refreshAll(context),
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 40),
            children: [
              DashboardHeader(
                onOpenProfile: () => _push(const ProfileView()),
                onOpenInbox: () => _push(const InboxView()),
                onOpenSettings: () => _push(const SettingsView()),
              ),
              const SizedBox(height: 16),
              DashboardGreeting(pending: pending),
              const SizedBox(height: 24),
              Row(
                children: [
                  Expanded(
                    child: DashboardBanner(
                      title: '오늘 할일',
                      count: pending,
                      icon: Icons.checklist_rounded,
                      color: palette.accent,
                      softColor: palette.accentSoft,
                      onTap: _openToday,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: DashboardBanner(
                      title: '완료된 일들',
                      count: provider.totalCompletedCount,
                      icon: Icons.task_alt_rounded,
                      color: palette.success,
                      softColor: palette.successSoft,
                      onTap: () => _push(const ArchiveView()),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              CalendarCard(
                markedDates: markedDates,
                selectedDay: _selectedDay,
                onDaySelected: (day) =>
                    setState(() => _selectedDay = dateOnly(day)),
              ),
              const SizedBox(height: 28),
              DayAgenda(
                day: _selectedDay,
                onOpenList: _openToday,
                // 완료·미완료 처리한 할 일은 목록에 없으므로 목록만 연다 (기한 지남은 그 탭에서 펼친다)
                onOpenTask: (task) => _push(
                  TodayTasksView(
                    focusTaskId: task.isDone || task.isMissed ? null : task.id,
                  ),
                ),
              ),
              const SizedBox(height: 28),
              DayRoutines(
                day: _selectedDay,
                onOpenList: () => _push(
                  const TodayTasksView(initialTab: TodayTasksView.routineTab),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
