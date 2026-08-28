import { Navigate, Route, Routes } from "react-router-dom";
import Landing from "./pages/Landing";
import Book from "./pages/Book";
import Offers from "./pages/Offers";
import Delivery from "./pages/Delivery";
import Party from "./pages/Party";
import GuestTable from "./pages/GuestTable";
import StaffLogin from "./pages/StaffLogin";
import StaffLayout from "./pages/StaffLayout";
import StaffFloor from "./pages/StaffFloor";
import StaffTables from "./pages/StaffTables";
import StaffKitchen from "./pages/StaffKitchen";
import StaffMenu from "./pages/StaffMenu";
import StaffBookings from "./pages/StaffBookings";
import StaffQR from "./pages/StaffQR";
import StaffPOS from "./pages/StaffPOS";
import StaffTeam from "./pages/StaffTeam";
import StaffPayroll from "./pages/StaffPayroll";
import StaffBooks from "./pages/StaffBooks";
import StaffSettings from "./pages/StaffSettings";
import StaffOffers from "./pages/StaffOffers";
import StaffServiceOrders from "./pages/StaffServiceOrders";
import PrintBill from "./pages/PrintBill";
import PrintPayslip from "./pages/PrintPayslip";
import Auth from "./pages/Auth";
import Account from "./pages/Account";
import Track from "./pages/Track";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/book" element={<Book />} />
      <Route path="/offers" element={<Offers />} />
      <Route path="/delivery" element={<Delivery />} />
      <Route path="/party" element={<Party />} />
      <Route path="/login" element={<Auth mode="login" />} />
      <Route path="/signup" element={<Auth mode="signup" />} />
      <Route path="/account" element={<Account />} />
      <Route path="/track/:orderId" element={<Track />} />
      <Route path="/t/:token/*" element={<GuestTable />} />
      <Route path="/staff/login" element={<StaffLogin />} />
      <Route path="/staff" element={<StaffLayout />}>
        <Route index element={<StaffFloor />} />
        <Route path="tables" element={<StaffTables />} />
        <Route path="pos/:tableId" element={<StaffPOS />} />
        <Route path="kitchen" element={<StaffKitchen />} />
        <Route path="menu" element={<StaffMenu />} />
        <Route path="bookings" element={<StaffBookings />} />
        <Route path="offers" element={<StaffOffers />} />
        <Route path="orders" element={<StaffServiceOrders />} />
        <Route path="qr" element={<StaffQR />} />
        <Route path="team" element={<StaffTeam />} />
        <Route path="payroll" element={<StaffPayroll />} />
        <Route path="books" element={<StaffBooks />} />
        <Route path="settings" element={<StaffSettings />} />
      </Route>
      <Route path="/print/payslip/:slipId" element={<PrintPayslip />} />
      <Route path="/print/:orderId" element={<PrintBill />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
