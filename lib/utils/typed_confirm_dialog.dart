import 'package:flutter/material.dart';
import '../theme/app_palette.dart';
import '../theme/app_typography.dart';

/// 되돌릴 수 없는 큰 작업 전에 [word]를 그대로 입력해야 [action] 버튼이 켜지는 확인창. 실행하면 true.
Future<bool> confirmTyped(
  BuildContext context, {
  required String title,
  required String message,
  required String word,
  required String action,
}) async {
  final result = await showDialog<bool>(
    context: context,
    builder: (ctx) {
      var typed = '';
      return StatefulBuilder(
        builder: (ctx, setState) {
          final palette = ctx.palette;
          final ready = typed.trim() == word;
          return AlertDialog(
            title: Text(title, style: ctx.text.h2),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(message, style: ctx.text.body),
                const SizedBox(height: 16),
                TextField(
                  autofocus: true,
                  onChanged: (v) => setState(() => typed = v),
                  decoration: InputDecoration(labelText: "확인을 위해 '$word'를 입력해 주세요"),
                ),
              ],
            ),
            // 삭제 확인창(confirm_dialog.dart)과 같은 모양: [취소] [실행] 나란히
            actions: [
              Row(
                children: [
                  Expanded(
                    child: FilledButton(
                      onPressed: () => Navigator.pop(ctx, false),
                      style: FilledButton.styleFrom(
                        backgroundColor: palette.fill,
                        foregroundColor: palette.bodyText,
                        minimumSize: const Size.fromHeight(50),
                      ),
                      child: const Text('취소'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: FilledButton(
                      onPressed: ready ? () => Navigator.pop(ctx, true) : null,
                      style: FilledButton.styleFrom(
                        backgroundColor: palette.danger,
                        minimumSize: const Size.fromHeight(50),
                      ),
                      child: Text(action),
                    ),
                  ),
                ],
              ),
            ],
          );
        },
      );
    },
  );
  return result ?? false;
}
