import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeviceHubOutlinedIcon from "@mui/icons-material/DeviceHubOutlined";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import LabelledNotesMenuIcon from "components/icons/LabelledNotesMenuIcon";
import { MenuItemType } from "sidebartypes";
export const EMAIL_REGEX = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z]{2,}$/;
export const PWD_REGEX =
  /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\W_])(?!.*\s).{8,16}$/;
export const EMAIL_RQD = "请输入邮箱";
export const EMAIL_WARN = "邮箱地址无效";
export const PWD_RQD = "请输入密码";
export const PWD_WARN =
  "密码必须包含1-9的数字、小写字母、大写字母、特殊字符，不能有空格，长度为8-16位";
export const FULLNAME_RQD = "请输入姓名";
export const PWD_NOT_MATCH = "两次输入的密码不一致";
export const CONFIRM_PWD_RQD = "请输入确认密码";

export enum NoteCardType {
  COLLABORATOR,
  NOTE,
  LABEL,
}
export const labelColorList = [
  "#fff",
  "#faafa8",
  "#f39f76",
  "#fff8b8",
  "#e2f6d3",
  "#b4ddd3",
  "#d4e4ed",
  "#aeccdc",
  "#d3bfdb",
  "#f6e2dd",
  "#e9e3d4",
  "#efeff1",
];
export const colorList = labelColorList;

export enum SidebarMenus {
  Notes = "笔记",
  Reminders = "提醒",
  Archive = "归档",
  Trash = "回收站",
  EditLabels = "编辑标签",
  LabelledNotes = "带标签的笔记",
  KnowledgeGraph = "知识图谱",
}

export const menuList: MenuItemType[] = [
  {
    name: SidebarMenus.Notes,
    path: "/note",
    iconSrc: EditNoteOutlinedIcon,
  },
  {
    name: SidebarMenus.Reminders,
    path: "/reminder",
    iconSrc: NotificationsActiveOutlinedIcon,
  },

  {
    name: SidebarMenus.Archive,
    path: "/archive",
    iconSrc: ArchiveOutlinedIcon,
  },
  {
    name: SidebarMenus.Trash,
    path: "/trash",
    iconSrc: DeleteOutlinedIcon,
  },
  {
    name: SidebarMenus.LabelledNotes,
    path: "/labellednotes",
    iconSrc: LabelledNotesMenuIcon,
  },
  {
    name: SidebarMenus.EditLabels,
    path: "/editlabels",
    iconSrc: EditOutlinedIcon,
  },
  {
    name: SidebarMenus.KnowledgeGraph,
    path: "/knowledge-graph",
    iconSrc: DeviceHubOutlinedIcon,
  },
];
