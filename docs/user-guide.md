# Time Manager — User Guide

Time Manager combines task planning, progress tracking, work-session logging, calendars, and time-zone conversion.

## 1. Sign in or create an account

1. Open the application and choose **Sign in** or **Create account**.
2. Sign in with an email and password, or continue with Google.
3. When creating an account with email, enter a matching password and confirmation. Passwords must contain at least six characters.
4. After signing in, use the navigation menu to open task management, Kanban, Work Days, the dashboard, and your profile.

Home, Calendar, and Time Zones can be used without signing in. The other personal-workspace pages require an account.

## 2. Daily Tasks

Open **Dailys** from the navigation menu. The page has a **Table View** and a **Calendar View**. When signed in, **Add Daily Task** is also available in the top bar.

### Create a task

1. Select **Add Daily Task** in the top bar.
2. Enter a task name (up to 15 characters), a description, and the date and time for the task.
3. Select **Save changes**. The new task appears in Daily Tasks with the **New** status.

The task name is displayed with its date. You cannot create another task with the same name on the same date.

### Find and manage a task in Table View

1. Select the **Table View** tab on the Daily Tasks page.
2. To find a task, type part of its name in **Search tasks...**. Select a column heading to sort by that column.
3. In the task's row, open the **More** (`...`) menu at the right to choose an action:
   - **Edit daily task** opens the edit form. Change the name, details, status, or scheduled date and time, then select **Save**. Choose **Cancel** to discard changes.
   - **Add sub task** opens the form for a subtask belonging to this task.
   - **Duplicate daily task** creates a copy of the task, including its subtasks.
   - **Delete daily task** removes the task and its subtasks. This action is immediate.
4. If the task has subtasks, select the expand control at the start of its row to show them. Use a subtask's **More** menu to view, edit, or delete it, or use its status selector to change its status.
5. Use **Columns** to show or hide table columns. Drag a column edge to resize it, and use **Prev** and **Next** to page through results.

### Use the weekly Calendar View

1. Select the **Calendar View** tab. The current week is shown initially.
2. Select a date to display its week. Use the previous/next arrows to change weeks or **Today** to return to the current week.
3. Select a task card to open its details drawer. The drawer shows the task description and its subtasks; use **Add Subtask** to add another one.
4. To edit, duplicate, delete, or add a subtask to a task from the calendar, hover over its card and open the **More** (`...`) menu. Choose the relevant action.

### Add and manage subtasks

1. Start from the parent task: choose **Add sub task** in its **More** menu in Table View or Calendar View, or open the task details drawer and select **Add Subtask**.
2. Enter the subtask name (up to 50 characters) and description.
3. Set its status and start and end date/time. The end must not be earlier than the start.
4. To include a checklist, open **Checklist (optional)**, select **Add checklist item**, and enter a description for each item. Remove an item with its erase control.
5. Select **Save** to create the subtask, or **Cancel** to close the form without saving.

To edit or remove a subtask, expand the parent task in Table View and open the subtask's **More** (`...`) menu, or open the parent task's details drawer and use the subtask controls. Choose **Edit sub task** to update its fields or checklist and save; choose **Delete sub task** to remove it. In the Kanban board, select **Edit** on a subtask to open the same edit form.

Check checklist items as work progresses. When a checklist is edited, no checked items means **New**, some checked items means **In Progress**, and all checked items means **Completed**. The parent task's status is recalculated from its subtasks: all completed means **Completed**; any in-progress or completed subtask means **In Progress**; no subtasks or all new subtasks means **New**.

## 3. Kanban Board

Open **Kanban Bord** from the navigation menu. The board contains three columns: **New**, **In Progress**, and **Completed**. Each card represents a subtask and shows its parent task, dates, and current status.

1. Type in the **Search...** field at the top of a column to find a subtask by name. Each column has its own search.
2. To change a subtask's status, open its status selector and choose **New**, **In Progress**, or **Completed**. The card moves to the matching column.
3. Select **Edit** on a card to change its name, details, dates, status, or checklist. Select **Save** to keep changes or **Cancel** to discard them.
4. Select the subtask details control on a card to view its description and checklist.
5. Drag the divider between columns to resize the panels.

## 4. Dashboard

1. Open **DashBoard** from the navigation menu.
2. Read the charts at the top to compare daily tasks and subtasks across **New**, **In Progress**, and **Completed**. Hover over a chart to see its values.
3. Scroll down to the statistic cards for individual counts.
4. Select the refresh icon on a card to reload that status count. Each card refreshes its own count.

The dashboard is a read-only overview; use Daily Tasks or Kanban to make changes.

## 5. Work Days

Open **Work Days** to log work intervals and review your annual and quarterly totals.

### Record a work session

1. In **Add work session**, select a date and time in the **Start** calendar. Use its date controls to navigate, and set the time with the time selector.
2. Repeat in the **End** calendar.
3. Select **Add interval**. The session is added to the quarter containing its start date.
4. If the end is before the start, correct the dates/times. Sessions that overlap an existing session are rejected; adjust the interval so it does not overlap, then submit again.

The displayed duration is the elapsed time between the recorded start and end. Breaks are not subtracted automatically, so include any unpaid break when choosing the session times.

### Edit, remove, and review sessions

1. Under **Sessions recorded**, expand **Q1**, **Q2**, **Q3**, or **Q4** to see that quarter's summary and sessions. The current quarter is marked **Current** and opens by default.
2. In a session row, select the pencil icon to edit its start and end. Select **Save** to apply the change or **Cancel** to leave it unchanged. The same date-order and overlap rules apply.
3. Select the trash icon to delete a session. Deletion happens immediately.
4. The quarter summary shows hours, session count, distinct working days, working days available, and public holidays that fall on weekdays. If a quarter has no sessions, it displays **No sessions in this quarter**.

### Working-day settings and annual totals

1. Scroll to the **year summary** to see total hours, distinct days worked, available working days, Romanian public holidays, weekend days, and non-working days.
2. The working-day count is calculated automatically from weekdays, excluding Romanian public holidays.
3. To use your own count, enter a whole number between **0** and the total days in the year in **Working days in [year] (optional)**, then select **Save**.
4. To restore the automatic count, clear the field and select **Save**. Leave the field blank for automatic calculation.

Holiday information is fetched online from OpenHolidays. If the service is unavailable, the holiday-dependent figures may not load.

## 6. Calendar

1. Open **Calendar** from the navigation menu.
2. Select a date in the inline calendar. The selected date and its week number appear above the month grid.
3. Use **Today** to select today's date.
4. Use the left and right arrow buttons around the month heading to move to the previous or next month.
5. Select a day in the month grid to update the selected date and week number. The week column shows the week number for each row.

## 7. Time Zones

Open **Time Zones** from the navigation menu. The page has two separate tools: converting a selected location's time to Romania, and comparing a selected Romanian date/time across other locations.

### Convert a location's time to Romania

1. In **Time in Romania for the selected timezone**, open the country selector.
2. Type a country or location in **Search country...**, then select a result. The selected location and Romania are shown side by side.
3. Enter the location's local hour and minute in the 24-hour fields. Hours are from 00 to 23 and minutes from 00 to 59.
4. Read the corresponding time and date in Romania. This conversion uses today's date.

### Compare Romania's time in other zones

1. In **Date and Time in Other Time Zones**, select the reference date and time using the calendar's date and time controls.
2. Open **Search time zone...**, type a country or location, and select it. Its time-zone card appears in the results. London and Tokyo are included by default.
3. The **Selected** line shows the reference date/time in Romania. Each card shows the converted local time, local date, and UTC offset.
4. Add more locations by repeating the search. Already-selected time zones are not added a second time.
5. Select the trash icon on a card to remove that location from the comparison.

The available list includes country-level time zones and selected cities that use different time zones.

## 8. Profile and account settings

Open **Profile** from the navigation menu while signed in.

### Change your profile name

1. In **Account Information**, edit the **Display Name** field.
2. Select **Save changes**. The page reloads after the update.

### Update email or password

1. In the **Security** section, enter the new address under **New Email**, then select **Update email**.
2. To change your password, enter a password of at least six characters under **New Password**, then select **Change password**.
3. If Firebase asks you to authenticate again, sign in and retry the change.

### Verify email and sign out

- Select **Verify email** to request a verification message. Check your inbox and follow the link. The status is shown under **Email status**.
- Review **Last sign-in**, **Account status**, and **Session** in the account summary.
- Select **Logout** at the bottom of the page to end your session.

Firebase may require you to sign in again before allowing sensitive account changes.

## 9. Appearance and quotes

1. In the top bar, open the theme control (sun/moon icon).
2. Choose **Light**, **Dark**, or **System**. The selected appearance is applied by the app.
3. To change the displayed inspirational quote, select **New quote** beneath it. Quotes are loaded online, so they may not appear without a network connection.

## Troubleshooting

- **A page asks you to sign in:** sign in and reopen the page.
- **Changes or data do not load:** check your internet connection and reload the page.
- **A Work Days request returns 404:** confirm the backend is running and restart it after route changes.
- **Work Days sessions cannot be saved:** confirm the end is after the start and the interval does not overlap another session.
- **Time-zone or holiday information is unavailable:** check your connection; time-zone calculations and Romanian holiday data rely on correct browser/runtime data and the holiday service.
