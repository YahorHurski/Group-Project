using Backend.Model;
using Backend.Services.Common;
using Backend.Services.DTOs;

namespace Backend.Services.Orders;

public interface IOrderService
{
    Task<Result<OrderDto>> CreateFromCartAsync(int userId);

    Task<IReadOnlyList<OrderDto>> GetForUserAsync(int userId);

    Task<IReadOnlyList<OrderDto>> GetAllAsync(OrderStatus? status = null);

    Task<Result<OrderDto>> UpdateStatusAsync(int orderId, OrderStatus newStatus);
}