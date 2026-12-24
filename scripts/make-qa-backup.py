#!/usr/bin/env python3
"""Generate an import-ready FocusFlow V5.20 backup of invented records."""
from argparse import ArgumentParser
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
import json


def fixture(today):
    def day(offset):
        return (today + timedelta(days=offset)).isoformat()

    def stamp(offset, hour, minute=0):
        value = datetime.combine(today + timedelta(days=offset), time(hour, minute))
        return value.astimezone().isoformat(timespec='seconds')

    def task(key, title, offset=None, **fields):
        return {
            'id': 'qa-task-' + key, 'title': '[QA] ' + title,
            'date': '' if offset is None else day(offset), 'time': '', 'duration': 30,
            'priority': 'normal', 'done': False, 'tags': ['qa'], **fields,
        }

    tasks = [
        task('inbox', 'Collect paper samples'),
        task('draft', 'Sketch a mock field report', 0, time='09:00', priority='high',
             description='Synthetic notes about an imaginary walk.',
             subtasks=[{'id': 'qa-sub-outline', 'title': 'Outline', 'done': True},
                       {'id': 'qa-sub-labels', 'title': 'Add sample labels', 'done': False}]),
        task('complete', 'Name the test project', -1, done=True, completedAt=stamp(-1, 11)),
        task('assignment', 'Practice worksheet', 1, subjectId='qa-subject-map',
             academicKind='assignment', dueDate=day(3), dueTime='16:00'),
        task('exam', 'Practice quiz', 7, time='10:00', subjectId='qa-subject-map', academicKind='exam'),
    ]
    habits = [
        {'id': 'qa-habit-read', 'name': '[QA] Read a sample page', 'category': 'Study',
         'createdDate': day(-8), 'schedule': 'daily',
         'history': {day(-3): True, day(-1): True}, 'skipped': {day(-2): True},
         'journal': {day(-1): 'I read a page about an imaginary island.'}},
        {'id': 'qa-habit-walk', 'name': '[QA] Walk the practice route', 'category': 'Health',
         'createdDate': day(-8), 'schedule': 'weekly', 'weeklyGoal': 3, 'weekdays': list(range(7)),
         'history': {day(-2): True}, 'skipped': {}, 'journal': {}},
    ]
    events = [
        {'id': 'qa-event-lab', 'title': '[QA] Practice lab', 'start': day(0), 'time': '14:00',
         'duration': 45, 'repeat': 'weekly', 'end': day(28), 'lead': None, 'exceptions': {day(7): None}},
        {'id': 'qa-event-review', 'title': '[QA] Synthetic review day', 'start': day(1), 'time': '',
         'duration': 0, 'repeat': 'none', 'end': '', 'lead': None, 'exceptions': {}},
    ]
    focus = [
        {'id': 'qa-focus-a', 'date': day(-1), 'at': stamp(-1, 9, 25), 'minutes': 25,
         'notes': '[QA] Drafted a sample outline.', 'subjectId': 'qa-subject-map'},
        {'id': 'qa-focus-b', 'date': day(-2), 'at': stamp(-2, 10, 15), 'minutes': 15,
         'notes': '[QA] Sketched sample icons.', 'subjectId': 'qa-subject-design'},
    ]
    subjects = [
        {'id': 'qa-subject-map', 'name': '[QA] Imaginary Cartography', 'color': 'teal', 'weeklyGoalMinutes': 90},
        {'id': 'qa-subject-design', 'name': '[QA] Paper Design', 'color': 'amber', 'weeklyGoalMinutes': 60},
    ]
    study = [
        {'id': 'qa-study-a', 'source': 'manual', 'subjectId': 'qa-subject-map',
         'startedAt': stamp(-1, 13), 'endedAt': stamp(-1, 13, 20), 'minutes': 20, 'notes': '[QA] Reviewed symbols.'},
    ]
    topics = [
        {'id': 'qa-topic-a', 'subjectId': 'qa-subject-map', 'title': '[QA] Map symbols', 'examId': 'qa-task-exam',
         'history': [{'id': 'qa-revision-a', 'at': stamp(-1, 13, 20), 'confidence': 3, 'notes': 'Synthetic review.'}]},
    ]
    settings = {'studentMode': True, 'workspaceMode': 'student', 'dailyIntent': 'QA – use invented records only'}
    data = {
        key: json.dumps(value, ensure_ascii=False, separators=(',', ':'))
        for key, value in {
            'focusflowV5Tasks': tasks, 'focusflowHabits': habits, 'focusflowCalendarEvents': events,
            'focusflowV5FocusLog': focus, 'focusflowSubjects': subjects, 'focusflowStudyLog': study,
            'focusflowRevisionTopics': topics, 'focusflowPreferences': settings,
        }.items()
    }
    return {'app': 'FocusFlow', 'version': '5.20', 'format': 1, 'schemaVersion': 2, 'kind': 'backup',
            'exportedAt': datetime.now(timezone.utc).isoformat(timespec='seconds'),
            'manifest': {'keys': sorted(data)}, 'data': data}


if __name__ == '__main__':
    cli = ArgumentParser(description=__doc__)
    cli.add_argument('output', type=Path, help='New output JSON file. Existing files are protected.')
    cli.add_argument('--date', type=date.fromisoformat, default=date.today(), help='Fixture day, YYYY-MM-DD. Default is today.')
    options = cli.parse_args()
    if not date(1900, 1, 9) <= options.date <= date(2199, 12, 3):
        cli.error('Choose a date that leaves the entire fixture within 1900–2199.')
    backup = fixture(options.date)
    with options.output.open('x', encoding='utf-8') as out:
        json.dump(backup, out, ensure_ascii=False, indent=2)
        out.write('\n')
    print(f'Created synthetic records dated around {options.date} in {options.output}')
